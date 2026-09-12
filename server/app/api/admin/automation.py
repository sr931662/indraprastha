"""Automation console: workflows, runs, templates, notifications, webhooks."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.automation import engine
from app.automation.events import Event
from app.core.deps import CurrentUser, DbSession, Pagination, require
from app.core.errors import BusinessRuleError, NotFoundError
from app.models.automation import (
    EmailTemplate,
    EventLog,
    Notification,
    OutboundMessage,
    WebhookEndpoint,
    Workflow,
    WorkflowAction,
    WorkflowRun,
)
from app.models.enums import RunStatus
from app.schemas.automation import (
    EmailTemplateIn,
    EmailTemplateOut,
    EventOut,
    ManualTrigger,
    NotificationOut,
    OutboundMessageOut,
    RunOut,
    WebhookEndpointIn,
    WebhookEndpointOut,
    WorkflowCreate,
    WorkflowOut,
    WorkflowUpdate,
)

router = APIRouter(tags=["admin:automation"])


async def _workflow(session: DbSession, workflow_id: uuid.UUID) -> Workflow:
    workflow = await session.get(
        Workflow, workflow_id, options=[selectinload(Workflow.actions)]
    )
    if workflow is None:
        raise NotFoundError("Workflow", workflow_id)
    return workflow


# ---------------------------------------------------------------- workflows
@router.get(
    "/workflows", response_model=list[WorkflowOut], dependencies=[require("automation.read")]
)
async def list_workflows(
    session: DbSession, active_only: bool = False, trigger_event: str | None = None
) -> list[WorkflowOut]:
    query = select(Workflow).options(selectinload(Workflow.actions))
    if active_only:
        query = query.where(Workflow.is_active.is_(True))
    if trigger_event:
        query = query.where(Workflow.trigger_event == trigger_event)

    result = await session.execute(query.order_by(Workflow.name))
    return [WorkflowOut.model_validate(row) for row in result.scalars().unique().all()]


@router.post(
    "/workflows",
    response_model=WorkflowOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("automation.write")],
)
async def create_workflow(
    session: DbSession, payload: WorkflowCreate, actor: CurrentUser
) -> WorkflowOut:
    existing = await session.execute(select(Workflow).where(Workflow.key == payload.key))
    if existing.scalar_one_or_none() is not None:
        raise BusinessRuleError(f"A workflow with the key '{payload.key}' already exists.")

    data = payload.model_dump()
    actions = data.pop("actions", [])

    workflow = Workflow(
        **{**data, "conditions": list(data["conditions"])}, created_by_id=actor.id
    )
    workflow.actions = [
        WorkflowAction(**{**action, "position": index})
        for index, action in enumerate(actions)
    ]

    session.add(workflow)
    await session.flush()
    return WorkflowOut.model_validate(workflow)


@router.get(
    "/workflows/{workflow_id}",
    response_model=WorkflowOut,
    dependencies=[require("automation.read")],
)
async def get_workflow(session: DbSession, workflow_id: uuid.UUID) -> WorkflowOut:
    return WorkflowOut.model_validate(await _workflow(session, workflow_id))


@router.patch(
    "/workflows/{workflow_id}",
    response_model=WorkflowOut,
    dependencies=[require("automation.write")],
)
async def update_workflow(
    session: DbSession, workflow_id: uuid.UUID, payload: WorkflowUpdate
) -> WorkflowOut:
    workflow = await _workflow(session, workflow_id)
    data = payload.model_dump(exclude_unset=True)
    actions = data.pop("actions", None)

    if workflow.is_system and actions is not None:
        raise BusinessRuleError(
            "System workflows ship with the product; copy it to a new workflow to change its steps."
        )

    for key, value in data.items():
        setattr(workflow, key, value)

    if actions is not None:
        # Replaced wholesale rather than patched: an action list is ordered, and
        # merging positions across two orderings is where step-skipping bugs live.
        workflow.actions = [
            WorkflowAction(**{**action, "position": index})
            for index, action in enumerate(actions)
        ]

    await session.flush()
    return WorkflowOut.model_validate(workflow)


@router.delete(
    "/workflows/{workflow_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[require("automation.write")],
)
async def delete_workflow(session: DbSession, workflow_id: uuid.UUID) -> Response:
    workflow = await _workflow(session, workflow_id)
    if workflow.is_system:
        raise BusinessRuleError("System workflows can be deactivated but not deleted.")
    await session.delete(workflow)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/workflows/{workflow_id}/trigger",
    dependencies=[require("automation.run")],
)
async def trigger_workflow(
    session: DbSession, workflow_id: uuid.UUID, payload: ManualTrigger, actor: CurrentUser
) -> dict:
    """Fire a workflow by hand — for `manual` triggers and for testing one live."""
    workflow = await _workflow(session, workflow_id)
    run = await engine.trigger_manual(
        session,
        workflow,
        context=payload.context,
        entity_type=payload.entity_type,
        entity_id=payload.entity_id,
        actor_id=actor.id,
    )
    return {"run_id": str(run.id), "status": run.status}


# --------------------------------------------------------------------- runs
@router.get("/runs", response_model=list[RunOut], dependencies=[require("automation.read")])
async def list_runs(
    session: DbSession,
    page: Pagination,
    run_status: RunStatus | None = None,
    workflow_id: uuid.UUID | None = None,
) -> list[RunOut]:
    query = select(WorkflowRun).options(selectinload(WorkflowRun.steps))
    if run_status:
        query = query.where(WorkflowRun.status == run_status)
    if workflow_id:
        query = query.where(WorkflowRun.workflow_id == workflow_id)

    result = await session.execute(
        query.order_by(WorkflowRun.created_at.desc()).offset(page.offset).limit(page.page_size)
    )
    return [RunOut.model_validate(row) for row in result.scalars().unique().all()]


@router.get("/runs/{run_id}", response_model=RunOut, dependencies=[require("automation.read")])
async def get_run(session: DbSession, run_id: uuid.UUID) -> RunOut:
    run = await session.get(WorkflowRun, run_id, options=[selectinload(WorkflowRun.steps)])
    if run is None:
        raise NotFoundError("Workflow run", run_id)
    return RunOut.model_validate(run)


@router.post(
    "/runs/{run_id}/retry", response_model=RunOut, dependencies=[require("automation.run")]
)
async def retry_run(session: DbSession, run_id: uuid.UUID) -> RunOut:
    """Resume a failed run from its last completed step, not from the beginning.

    Replaying from step one would re-send emails and re-create tasks that the
    first attempt already did.
    """
    run = await session.get(WorkflowRun, run_id, options=[selectinload(WorkflowRun.steps)])
    if run is None:
        raise NotFoundError("Workflow run", run_id)
    if run.status not in {RunStatus.FAILED, RunStatus.CANCELLED}:
        raise BusinessRuleError(f"A run with status '{run.status}' cannot be retried.")

    run.status = RunStatus.PENDING
    run.error = None
    await session.flush()
    await engine.execute_run(session, run)
    return RunOut.model_validate(run)


@router.post(
    "/runs/{run_id}/cancel", response_model=RunOut, dependencies=[require("automation.run")]
)
async def cancel_run(session: DbSession, run_id: uuid.UUID) -> RunOut:
    run = await session.get(WorkflowRun, run_id, options=[selectinload(WorkflowRun.steps)])
    if run is None:
        raise NotFoundError("Workflow run", run_id)
    if run.status in {RunStatus.SUCCEEDED, RunStatus.FAILED}:
        raise BusinessRuleError("That run has already finished.")

    run.status = RunStatus.CANCELLED
    run.finished_at = datetime.now(UTC)
    await session.flush()
    return RunOut.model_validate(run)


# ------------------------------------------------------------------- events
@router.get("/events", response_model=list[EventOut], dependencies=[require("automation.read")])
async def list_events(
    session: DbSession, page: Pagination, name: str | None = None
) -> list[EventOut]:
    query = select(EventLog)
    if name:
        query = query.where(EventLog.name == name)
    result = await session.execute(
        query.order_by(EventLog.created_at.desc()).offset(page.offset).limit(page.page_size)
    )
    return [EventOut.model_validate(row) for row in result.scalars().all()]


@router.get("/events/catalogue", dependencies=[require("automation.read")])
async def event_catalogue() -> list[dict]:
    """Every event a workflow can trigger on, for the workflow builder's picker."""
    return [
        {"name": value, "module": value.split(".")[0]}
        for key, value in vars(Event).items()
        if not key.startswith("_") and isinstance(value, str)
    ]


@router.post("/events/replay/{event_id}", dependencies=[require("automation.run")])
async def replay_event(session: DbSession, event_id: uuid.UUID) -> dict:
    """Re-dispatch a stored event.

    Useful after fixing a broken workflow: the original event is still on
    record, so the work it should have done can be done now.
    """
    event = await session.get(EventLog, event_id)
    if event is None:
        raise NotFoundError("Event", event_id)

    runs = await engine.dispatch_event(session, event)
    return {"matched": len(runs), "run_ids": [str(run.id) for run in runs]}


# ---------------------------------------------------------------- templates
@router.get(
    "/email-templates",
    response_model=list[EmailTemplateOut],
    dependencies=[require("automation.read")],
)
async def list_templates(session: DbSession) -> list[EmailTemplateOut]:
    result = await session.execute(select(EmailTemplate).order_by(EmailTemplate.key))
    return [EmailTemplateOut.model_validate(row) for row in result.scalars().all()]


@router.put(
    "/email-templates/{key}",
    response_model=EmailTemplateOut,
    dependencies=[require("automation.write")],
)
async def upsert_template(
    session: DbSession, key: str, payload: EmailTemplateIn
) -> EmailTemplateOut:
    result = await session.execute(select(EmailTemplate).where(EmailTemplate.key == key))
    template = result.scalar_one_or_none()

    if template is None:
        template = EmailTemplate(key=key)
        session.add(template)

    for field, value in payload.model_dump(exclude={"key"}).items():
        setattr(template, field, value)

    await session.flush()
    return EmailTemplateOut.model_validate(template)


@router.get(
    "/messages",
    response_model=list[OutboundMessageOut],
    dependencies=[require("automation.read")],
)
async def list_messages(
    session: DbSession, page: Pagination, message_status: str | None = None
) -> list[OutboundMessageOut]:
    """The outbound queue — the answer to "did the client actually get that?"."""
    query = select(OutboundMessage)
    if message_status:
        query = query.where(OutboundMessage.status == message_status)
    result = await session.execute(
        query.order_by(OutboundMessage.created_at.desc())
        .offset(page.offset)
        .limit(page.page_size)
    )
    return [OutboundMessageOut.model_validate(row) for row in result.scalars().all()]


# ------------------------------------------------------------ notifications
@router.get("/notifications", response_model=list[NotificationOut])
async def my_notifications(
    session: DbSession, actor: CurrentUser, page: Pagination, unread_only: bool = False
) -> list[NotificationOut]:
    """Always scoped to the caller — there is no path to another user's inbox."""
    query = select(Notification).where(Notification.user_id == actor.id)
    if unread_only:
        query = query.where(Notification.read_at.is_(None))

    result = await session.execute(
        query.order_by(Notification.created_at.desc()).offset(page.offset).limit(page.page_size)
    )
    return [NotificationOut.model_validate(row) for row in result.scalars().all()]


@router.post("/notifications/read", response_model=dict)
async def mark_read(
    session: DbSession, actor: CurrentUser, notification_id: uuid.UUID | None = None
) -> dict:
    query = select(Notification).where(
        Notification.user_id == actor.id, Notification.read_at.is_(None)
    )
    if notification_id:
        query = query.where(Notification.id == notification_id)

    result = await session.execute(query)
    now = datetime.now(UTC)
    rows = list(result.scalars().all())
    for row in rows:
        row.read_at = now

    await session.flush()
    return {"marked": len(rows)}


# ----------------------------------------------------------------- webhooks
@router.get(
    "/webhooks",
    response_model=list[WebhookEndpointOut],
    dependencies=[require("automation.read")],
)
async def list_webhooks(session: DbSession) -> list[WebhookEndpointOut]:
    result = await session.execute(select(WebhookEndpoint).order_by(WebhookEndpoint.name))
    return [WebhookEndpointOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/webhooks",
    response_model=WebhookEndpointOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("automation.webhook.write")],
)
async def create_webhook(session: DbSession, payload: WebhookEndpointIn) -> WebhookEndpointOut:
    """Register an outbound endpoint.

    The schema requires https and the `http_webhook` action will only post to a
    registered row, so a workflow cannot be pointed at an internal address.
    """
    import secrets

    endpoint = WebhookEndpoint(**payload.model_dump(), secret=secrets.token_urlsafe(32))
    session.add(endpoint)
    await session.flush()
    return WebhookEndpointOut.model_validate(endpoint)


@router.delete(
    "/webhooks/{endpoint_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[require("automation.webhook.write")],
)
async def delete_webhook(session: DbSession, endpoint_id: uuid.UUID) -> Response:
    endpoint = await session.get(WebhookEndpoint, endpoint_id)
    if endpoint is None:
        raise NotFoundError("Webhook endpoint", endpoint_id)
    await session.delete(endpoint)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ------------------------------------------------------------------ metrics
@router.get("/metrics", dependencies=[require("automation.read")])
async def automation_metrics(session: DbSession) -> dict:
    """Run health at a glance — the number that tells you automation is broken."""
    counts = await session.execute(
        select(WorkflowRun.status, func.count()).group_by(WorkflowRun.status)
    )
    by_status = {str(key): int(value) for key, value in counts.all()}

    queued = await session.execute(
        select(func.count()).select_from(OutboundMessage).where(OutboundMessage.status == "queued")
    )
    active = await session.execute(
        select(func.count()).select_from(Workflow).where(Workflow.is_active.is_(True))
    )
    return {
        "runsByStatus": by_status,
        "activeWorkflows": int(active.scalar() or 0),
        "queuedMessages": int(queued.scalar() or 0),
        "failed": by_status.get(RunStatus.FAILED, 0),
        "waiting": by_status.get(RunStatus.WAITING, 0),
    }
