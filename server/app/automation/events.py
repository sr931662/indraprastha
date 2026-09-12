"""Domain events.

Services emit events; the automation engine is the only consumer that matters
today, but webhooks and analytics can subscribe to the same stream without the
emitting code changing.

Events are written to `event_log` inside the caller's transaction. That means an
event can never describe something that was subsequently rolled back.
"""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.automation import EventLog


class Event:
    """Canonical event names. Strings, but centralised so typos surface here."""

    # ------------------------------------------------------------------ CRM
    LEAD_CREATED = "lead.created"
    LEAD_ASSIGNED = "lead.assigned"
    LEAD_STATUS_CHANGED = "lead.status_changed"
    LEAD_QUALIFIED = "lead.qualified"
    LEAD_SLA_BREACHED = "lead.sla_breached"
    DEAL_CREATED = "deal.created"
    DEAL_STAGE_CHANGED = "deal.stage_changed"
    DEAL_WON = "deal.won"
    DEAL_LOST = "deal.lost"
    DEAL_STALE = "deal.stale"
    ACTIVITY_LOGGED = "activity.logged"
    TASK_CREATED = "task.created"
    TASK_COMPLETED = "task.completed"
    TASK_OVERDUE = "task.overdue"
    APPLICATION_RECEIVED = "application.received"
    APPLICATION_STAGE_CHANGED = "application.stage_changed"
    SUBSCRIBER_ADDED = "subscriber.added"

    # ------------------------------------------------------------------ CMS
    CONTENT_CREATED = "content.created"
    CONTENT_UPDATED = "content.updated"
    CONTENT_PUBLISHED = "content.published"
    CONTENT_UNPUBLISHED = "content.unpublished"
    CONTENT_SCHEDULED = "content.scheduled"
    MEDIA_UPLOADED = "media.uploaded"

    # ------------------------------------------------------------ commerce
    ORDER_CREATED = "order.created"
    ORDER_PAID = "order.paid"
    LICENCE_ISSUED = "licence.issued"
    LICENCE_REVOKED = "licence.revoked"
    DOWNLOAD_GRANTED = "download.granted"
    REVIEW_SUBMITTED = "review.submitted"

    # ------------------------------------------------------------------ ERP
    ENGAGEMENT_CREATED = "engagement.created"
    PO_SUBMITTED = "po.submitted"
    PO_APPROVED = "po.approved"
    PO_REJECTED = "po.rejected"
    INVOICE_ISSUED = "invoice.issued"
    INVOICE_PAID = "invoice.paid"
    INVOICE_OVERDUE = "invoice.overdue"
    PAYMENT_RECORDED = "payment.recorded"
    BUDGET_THRESHOLD_CROSSED = "budget.threshold_crossed"
    STOCK_BELOW_REORDER = "stock.below_reorder"
    EXPENSE_SUBMITTED = "expense.submitted"
    TIMESHEET_SUBMITTED = "timesheet.submitted"

    # ---------------------------------------------------------------- misc
    SCHEDULE_TICK = "schedule.tick"
    WEBHOOK_RECEIVED = "webhook.received"


ALL_EVENTS: list[str] = sorted(
    value
    for key, value in vars(Event).items()
    if not key.startswith("_") and isinstance(value, str)
)


async def emit(
    session: AsyncSession,
    name: str,
    *,
    entity_type: str | None = None,
    entity_id: uuid.UUID | None = None,
    payload: dict[str, Any] | None = None,
    actor_id: uuid.UUID | None = None,
    request_id: str | None = None,
) -> EventLog:
    """Record a domain event.

    Flushed (not committed) so it shares the caller's transaction: if the caller
    rolls back, the event disappears with it.
    """
    event = EventLog(
        name=name,
        entity_type=entity_type,
        entity_id=entity_id,
        payload=_jsonable(payload or {}),
        actor_id=actor_id,
        request_id=request_id,
    )
    session.add(event)
    await session.flush()
    return event


def _jsonable(value: Any) -> Any:
    """Coerce UUIDs, datetimes and Decimals so the payload survives JSON storage."""
    import datetime as _dt
    from decimal import Decimal

    if isinstance(value, dict):
        return {str(k): _jsonable(v) for k, v in value.items()}
    if isinstance(value, list | tuple | set):
        return [_jsonable(v) for v in value]
    if isinstance(value, uuid.UUID):
        return str(value)
    if isinstance(value, _dt.datetime | _dt.date):
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    return value
