"""Workflow action handlers.

Each handler receives the rendered config plus the run context and returns a
JSON-serialisable result, which is stored on the run step. That stored output is
the audit trail an operator reads when asking "what did this automation do?".

Adding an action = write a function + register it. Nothing else changes.
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.automation.conditions import render_template
from app.core.security import sign_payload
from app.models.auth import User
from app.models.automation import (
    ActionKind,
    EmailTemplate,
    Notification,
    OutboundMessage,
    WebhookEndpoint,
)
from app.models.crm import Activity, Deal, Lead, PipelineStage, Task
from app.models.enums import ActivityKind

logger = logging.getLogger("app.automation.actions")

ActionHandler = Callable[[AsyncSession, dict[str, Any], dict[str, Any]], Awaitable[dict[str, Any]]]

_REGISTRY: dict[str, ActionHandler] = {}

# Only these fields may be written by an UPDATE_FIELD action. Without an
# allowlist a workflow could rewrite anything, including ownership or amounts.
UPDATABLE_FIELDS: dict[str, set[str]] = {
    "lead": {"status", "score", "owner_id", "source_detail", "project_type", "budget_band"},
    "deal": {"status", "probability", "expected_close_on", "value", "owner_id", "lost_reason"},
    "task": {"priority", "assignee_id", "due_at"},
}


def register(kind: str) -> Callable[[ActionHandler], ActionHandler]:
    def decorator(func: ActionHandler) -> ActionHandler:
        _REGISTRY[kind] = func
        return func

    return decorator


def get_handler(kind: str) -> ActionHandler | None:
    return _REGISTRY.get(kind)


def registered_kinds() -> list[str]:
    return sorted(_REGISTRY)


# --------------------------------------------------------------------- utils
def _uuid_or_none(value: Any) -> uuid.UUID | None:
    if not value:
        return None
    try:
        return value if isinstance(value, uuid.UUID) else uuid.UUID(str(value))
    except (ValueError, AttributeError, TypeError):
        return None


def _entity_ref(context: dict[str, Any]) -> tuple[str | None, uuid.UUID | None]:
    event = context.get("event", {})
    return event.get("entity_type"), _uuid_or_none(event.get("entity_id"))


async def _load_entity(session: AsyncSession, entity_type: str | None, entity_id: uuid.UUID | None):
    mapping = {"lead": Lead, "deal": Deal, "task": Task}
    model = mapping.get(entity_type or "")
    if not model or not entity_id:
        return None
    return await session.get(model, entity_id)


# ------------------------------------------------------------------ handlers
@register(ActionKind.SEND_EMAIL)
async def send_email(
    session: AsyncSession, config: dict[str, Any], context: dict[str, Any]
) -> dict[str, Any]:
    """Queue an email. Never sends inline — the worker owns delivery."""
    to_address = config.get("to") or context.get("event", {}).get("payload", {}).get("email")
    if not to_address:
        return {"skipped": True, "reason": "no recipient resolved"}

    subject = config.get("subject", "")
    body = config.get("body", "")
    template_key = config.get("template_key")

    # Resolve the template at queue time, not at send time. What lands in the
    # outbound table is then exactly what the recipient will read — which is
    # what makes the queue an audit trail rather than a promise.
    if template_key and not (subject and body):
        found = await session.execute(
            select(EmailTemplate).where(
                EmailTemplate.key == template_key, EmailTemplate.is_active.is_(True)
            )
        )
        template = found.scalar_one_or_none()
        if template is None:
            return {"skipped": True, "reason": f"no active email template '{template_key}'"}
        subject = subject or render_template(template.subject, context)
        body = body or render_template(template.body, context)

    message = OutboundMessage(
        channel="email",
        to_address=str(to_address),
        cc=config.get("cc") or [],
        subject=subject,
        body=body,
        template_key=config.get("template_key"),
        template_context=context.get("event", {}).get("payload", {}),
        entity_type=context.get("event", {}).get("entity_type"),
        entity_id=_uuid_or_none(context.get("event", {}).get("entity_id")),
        workflow_run_id=_uuid_or_none(context.get("run_id")),
    )
    session.add(message)
    await session.flush()
    return {"queued_message_id": str(message.id), "to": to_address}


@register(ActionKind.CREATE_TASK)
async def create_task(
    session: AsyncSession, config: dict[str, Any], context: dict[str, Any]
) -> dict[str, Any]:
    entity_type, entity_id = _entity_ref(context)

    due_at = None
    if (due_in := config.get("due_in_hours")) is not None:
        try:
            due_at = datetime.now(UTC) + timedelta(hours=float(due_in))
        except (TypeError, ValueError):
            due_at = None

    assignee_id = _uuid_or_none(config.get("assignee_id"))
    if not assignee_id and (owner := context.get("event", {}).get("payload", {}).get("owner_id")):
        assignee_id = _uuid_or_none(owner)

    task = Task(
        title=config.get("title", "Follow up"),
        description=config.get("description"),
        priority=config.get("priority", "normal"),
        entity_type=config.get("entity_type") or entity_type,
        entity_id=_uuid_or_none(config.get("entity_id")) or entity_id,
        assignee_id=assignee_id,
        due_at=due_at,
        workflow_run_id=_uuid_or_none(context.get("run_id")),
    )
    session.add(task)
    await session.flush()
    return {"task_id": str(task.id), "title": task.title, "due_at": due_at.isoformat() if due_at else None}


@register(ActionKind.CREATE_ACTIVITY)
async def create_activity(
    session: AsyncSession, config: dict[str, Any], context: dict[str, Any]
) -> dict[str, Any]:
    entity_type, entity_id = _entity_ref(context)
    if not entity_id:
        return {"skipped": True, "reason": "no entity on the event"}

    activity = Activity(
        kind=config.get("kind", ActivityKind.SYSTEM),
        subject=config.get("subject", "Automated update"),
        body=config.get("body"),
        entity_type=config.get("entity_type") or entity_type or "lead",
        entity_id=entity_id,
        deal_id=entity_id if (entity_type == "deal") else None,
        actor_label=config.get("actor_label", "automation"),
        occurred_at=datetime.now(UTC),
        meta={"workflow_run_id": context.get("run_id")},
    )
    session.add(activity)
    await session.flush()
    return {"activity_id": str(activity.id)}


@register(ActionKind.UPDATE_FIELD)
async def update_field(
    session: AsyncSession, config: dict[str, Any], context: dict[str, Any]
) -> dict[str, Any]:
    entity_type, entity_id = _entity_ref(context)
    entity_type = config.get("entity_type") or entity_type
    entity_id = _uuid_or_none(config.get("entity_id")) or entity_id

    field = config.get("field")
    if not field:
        return {"skipped": True, "reason": "no field given"}

    allowed = UPDATABLE_FIELDS.get(entity_type or "", set())
    if field not in allowed:
        # Refuse rather than silently writing somewhere sensitive.
        return {"skipped": True, "reason": f"field '{field}' is not updatable on {entity_type}"}

    entity = await _load_entity(session, entity_type, entity_id)
    if entity is None:
        return {"skipped": True, "reason": "entity not found"}

    before = getattr(entity, field, None)
    setattr(entity, field, config.get("value"))
    await session.flush()
    return {"entity": entity_type, "field": field, "from": str(before), "to": config.get("value")}


@register(ActionKind.ASSIGN_OWNER)
async def assign_owner(
    session: AsyncSession, config: dict[str, Any], context: dict[str, Any]
) -> dict[str, Any]:
    """Assign explicitly, or round-robin across users holding a permission."""
    entity_type, entity_id = _entity_ref(context)
    entity = await _load_entity(session, entity_type, entity_id)
    if entity is None or not hasattr(entity, "owner_id"):
        return {"skipped": True, "reason": "entity has no owner field"}

    owner_id = _uuid_or_none(config.get("owner_id"))

    if not owner_id and config.get("strategy") == "round_robin":
        rows = await session.execute(
            select(User).where(User.is_active.is_(True)).order_by(User.created_at)
        )
        candidates = [u for u in rows.scalars().all() if u.has_permission("crm.lead.write")]
        if candidates:
            # Deterministic spread without keeping a cursor anywhere.
            bucket = int(str(entity_id).replace("-", "")[-6:], 16) if entity_id else 0
            owner_id = candidates[bucket % len(candidates)].id

    if not owner_id:
        return {"skipped": True, "reason": "no owner resolved"}

    entity.owner_id = owner_id
    await session.flush()
    return {"entity": entity_type, "owner_id": str(owner_id)}


@register(ActionKind.MOVE_DEAL_STAGE)
async def move_deal_stage(
    session: AsyncSession, config: dict[str, Any], context: dict[str, Any]
) -> dict[str, Any]:
    _, entity_id = _entity_ref(context)
    deal_id = _uuid_or_none(config.get("deal_id")) or entity_id
    deal = await session.get(Deal, deal_id) if deal_id else None
    if deal is None:
        return {"skipped": True, "reason": "deal not found"}

    stage_key = config.get("stage_key")
    row = await session.execute(
        select(PipelineStage).where(
            PipelineStage.pipeline_id == deal.pipeline_id, PipelineStage.key == stage_key
        )
    )
    stage = row.scalar_one_or_none()
    if stage is None:
        return {"skipped": True, "reason": f"stage '{stage_key}' not in this pipeline"}

    previous = str(deal.stage_id)
    deal.stage_id = stage.id
    deal.probability = stage.probability
    await session.flush()
    return {"deal_id": str(deal.id), "from_stage": previous, "to_stage": stage.key}


@register(ActionKind.CREATE_LEAD)
async def create_lead(
    session: AsyncSession, config: dict[str, Any], context: dict[str, Any]
) -> dict[str, Any]:
    from app.services.crm import generate_reference

    lead = Lead(
        reference=await generate_reference(session, Lead, "LEAD"),
        name=config.get("name", "Unknown"),
        email=config.get("email", ""),
        phone=config.get("phone", ""),
        enquiry_type=config.get("enquiry_type", "General Enquiry"),
        message=config.get("message", ""),
        source=config.get("source", "automation"),
        meta={"workflow_run_id": context.get("run_id")},
    )
    session.add(lead)
    await session.flush()
    return {"lead_id": str(lead.id), "reference": lead.reference}


@register(ActionKind.NOTIFY_USER)
async def notify_user(
    session: AsyncSession, config: dict[str, Any], context: dict[str, Any]
) -> dict[str, Any]:
    """Notify a specific user, or everyone holding a permission."""
    entity_type, entity_id = _entity_ref(context)
    recipients: list[uuid.UUID] = []

    if explicit := _uuid_or_none(config.get("user_id")):
        recipients.append(explicit)
    elif permission := config.get("permission"):
        rows = await session.execute(select(User).where(User.is_active.is_(True)))
        recipients = [u.id for u in rows.scalars().all() if u.has_permission(permission)]

    if not recipients:
        return {"skipped": True, "reason": "no recipients resolved"}

    for user_id in recipients:
        session.add(
            Notification(
                user_id=user_id,
                title=config.get("title", "Update"),
                body=config.get("body"),
                level=config.get("level", "info"),
                link=config.get("link"),
                entity_type=entity_type,
                entity_id=entity_id,
                workflow_run_id=_uuid_or_none(context.get("run_id")),
            )
        )
    await session.flush()
    return {"notified": len(recipients)}


@register(ActionKind.HTTP_WEBHOOK)
async def http_webhook(
    session: AsyncSession, config: dict[str, Any], context: dict[str, Any]
) -> dict[str, Any]:
    """POST to an external URL, signed so the receiver can verify us.

    Only endpoints registered in `webhook_endpoints` may be called — a workflow
    must not be able to make the server POST to an arbitrary address (SSRF).
    """
    import json

    import httpx

    endpoint_id = _uuid_or_none(config.get("endpoint_id"))
    endpoint = await session.get(WebhookEndpoint, endpoint_id) if endpoint_id else None

    if endpoint is None or not endpoint.is_active:
        return {"skipped": True, "reason": "no active registered endpoint"}

    body = json.dumps(
        {"event": context.get("event", {}), "data": config.get("payload", {})}, default=str
    )
    headers = {
        "Content-Type": "application/json",
        "X-Indraprastha-Signature": sign_payload(body),
        "X-Indraprastha-Event": context.get("event", {}).get("name", ""),
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(endpoint.url, content=body, headers=headers)
        ok = response.status_code < 400
        endpoint.last_success_at = datetime.now(UTC) if ok else endpoint.last_success_at
        if not ok:
            endpoint.last_failure_at = datetime.now(UTC)
            endpoint.failure_count += 1
        await session.flush()
        return {"status_code": response.status_code, "ok": ok}
    except Exception as exc:  # network failures must not kill the run
        endpoint.last_failure_at = datetime.now(UTC)
        endpoint.failure_count += 1
        await session.flush()
        logger.warning("Webhook delivery failed: %s", exc)
        return {"ok": False, "error": str(exc)}


@register(ActionKind.WAIT)
async def wait(
    _session: AsyncSession, config: dict[str, Any], _context: dict[str, Any]
) -> dict[str, Any]:
    """Pause the run. The engine reads `resume_in_seconds` and parks the run."""
    seconds = config.get("seconds")
    if seconds is None:
        seconds = float(config.get("minutes", 0)) * 60 or float(config.get("hours", 0)) * 3600
    try:
        seconds = max(0.0, float(seconds))
    except (TypeError, ValueError):
        seconds = 0.0
    return {"resume_in_seconds": seconds}
