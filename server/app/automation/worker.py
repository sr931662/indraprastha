"""Background worker: scheduled workflows, parked runs, outbound queue, SLA sweeps.

Runs as an asyncio task inside the API process, which is right for a single-node
deployment. At higher volume, point `run_forever` at its own process (or swap the
loop for Celery/ARQ) — nothing else has to change, because all state is in the
database rather than in memory.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import select, update

from app.automation import engine
from app.automation.events import Event, emit
from app.core.config import settings
from app.core.database import SessionLocal
from app.core.locks import WORKER_LOCK, advisory_lock
from app.core.types import as_utc
from app.models.automation import EventLog, OutboundMessage, Workflow
from app.models.commerce import DownloadGrant
from app.models.crm import Deal, Lead, Task
from app.models.enums import DealStatus, InvoiceStatus, TriggerKind
from app.models.erp import Invoice
from app.services import mail

logger = logging.getLogger("app.automation.worker")

MAX_SEND_ATTEMPTS = 5


async def _tick_events() -> int:
    """Dispatch anything emitted but not yet processed."""
    async with SessionLocal() as session:
        count = await engine.process_pending(session)
        await session.commit()
        return count


async def _tick_waiting() -> int:
    async with SessionLocal() as session:
        count = await engine.resume_waiting_runs(session)
        await session.commit()
        return count


async def _tick_retries() -> int:
    async with SessionLocal() as session:
        count = await engine.retry_failed_runs(session)
        await session.commit()
        return count


async def _tick_outbound() -> int:
    """Deliver queued messages.

    A message is only marked `sent` when a transport actually accepted it. With
    no SMTP host configured it becomes `suppressed` instead — visible in the
    admin console as "this was never sent", rather than a green row that quietly
    went nowhere.
    """
    async with SessionLocal() as session:
        result = await session.execute(
            select(OutboundMessage)
            .where(
                OutboundMessage.status == "queued",
                OutboundMessage.attempts < MAX_SEND_ATTEMPTS,
            )
            .order_by(OutboundMessage.created_at)
            .limit(settings.automation_batch_size)
        )
        messages = result.scalars().all()

        if messages and not settings.mail_enabled:
            for message in messages:
                message.status = "suppressed"
                message.error = "No SMTP host configured; message was not sent."
            logger.warning(
                "Suppressed %d queued message(s): SMTP_HOST is not configured.",
                len(messages),
            )
            await session.commit()
            return 0

        delivered = 0
        for message in messages:
            message.attempts += 1
            try:
                await mail.deliver(message)
                message.status = "sent"
                message.sent_at = datetime.now(UTC)
                message.error = None
                delivered += 1
            except Exception as exc:
                message.error = str(exc)[:1000]
                if message.attempts >= MAX_SEND_ATTEMPTS:
                    message.status = "failed"
                logger.warning("Message %s delivery failed: %s", message.id, exc)

        await session.commit()
        return delivered


async def _tick_schedules() -> int:
    """Fire SCHEDULE-triggered workflows whose interval has elapsed.

    Interval-based rather than full cron: `every_minutes` covers the real cases
    here (nightly digests, hourly sweeps) without a cron parser dependency.
    """
    fired = 0
    async with SessionLocal() as session:
        result = await session.execute(
            select(Workflow).where(
                Workflow.is_active.is_(True), Workflow.trigger_kind == TriggerKind.SCHEDULE
            )
        )
        for workflow in result.scalars().unique().all():
            every = int((workflow.trigger_config or {}).get("every_minutes", 0) or 0)
            if every <= 0:
                continue

            due = (
                workflow.last_run_at is None
                or (datetime.now(UTC) - as_utc(workflow.last_run_at)).total_seconds() >= every * 60
            )
            if due:
                await engine.trigger_manual(session, workflow, {"scheduled": True})
                fired += 1

        await session.commit()
    return fired


async def _tick_sla() -> int:
    """Emit events for things that have quietly gone wrong.

    These are the sweeps that turn "nobody noticed" into an actionable event:
    unanswered leads, stale deals, overdue tasks and invoices.
    """
    emitted = 0
    now = datetime.now(UTC)

    async with SessionLocal() as session:
        # Leads past their first-response deadline.
        result = await session.execute(
            select(Lead).where(
                Lead.first_responded_at.is_(None),
                Lead.first_response_due_at.is_not(None),
                Lead.first_response_due_at < now,
                Lead.meta["sla_flagged"].as_boolean().is_(None)
                if not settings.is_sqlite
                else Lead.first_response_due_at < now,
            )
        )
        for lead in result.scalars().all():
            if (lead.meta or {}).get("sla_flagged"):
                continue
            lead.meta = {**(lead.meta or {}), "sla_flagged": True}
            await emit(
                session,
                Event.LEAD_SLA_BREACHED,
                entity_type="lead",
                entity_id=lead.id,
                payload={
                    "reference": lead.reference,
                    "name": lead.name,
                    "email": lead.email,
                    "owner_id": str(lead.owner_id) if lead.owner_id else None,
                    "due_at": lead.first_response_due_at.isoformat(),
                },
            )
            emitted += 1

        # Deals with no activity for longer than their stage allows.
        result = await session.execute(select(Deal).where(Deal.status == DealStatus.OPEN))
        for deal in result.scalars().unique().all():
            stage = deal.stage
            if stage is None or not stage.stale_after_days:
                continue
            reference_time = deal.last_activity_at or deal.created_at
            if reference_time is None:
                continue
            # `as_utc` because SQLite returns naive datetimes and subtracting
            # one from an aware `now` is a TypeError, not a wrong answer.
            reference_time = as_utc(reference_time)
            if (now - reference_time).days < stage.stale_after_days:
                continue
            if (deal.meta or {}).get("stale_flagged_stage") == str(deal.stage_id):
                continue

            deal.meta = {**(deal.meta or {}), "stale_flagged_stage": str(deal.stage_id)}
            await emit(
                session,
                Event.DEAL_STALE,
                entity_type="deal",
                entity_id=deal.id,
                payload={
                    "reference": deal.reference,
                    "title": deal.title,
                    "stage": stage.key,
                    "owner_id": str(deal.owner_id) if deal.owner_id else None,
                    "days_idle": (now - reference_time).days,
                },
            )
            emitted += 1

        # Overdue tasks.
        result = await session.execute(
            select(Task).where(Task.completed_at.is_(None), Task.due_at.is_not(None), Task.due_at < now)
        )
        for task in result.scalars().all():
            await emit(
                session,
                Event.TASK_OVERDUE,
                entity_type="task",
                entity_id=task.id,
                payload={
                    "title": task.title,
                    "assignee_id": str(task.assignee_id) if task.assignee_id else None,
                    "due_at": task.due_at.isoformat() if task.due_at else None,
                },
            )
            emitted += 1

        # Invoices past their due date that still carry a balance.
        result = await session.execute(
            select(Invoice).where(
                Invoice.status.in_([InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID]),
                Invoice.due_date.is_not(None),
                Invoice.due_date < date.today(),
            )
        )
        for invoice in result.scalars().unique().all():
            invoice.status = InvoiceStatus.OVERDUE
            await emit(
                session,
                Event.INVOICE_OVERDUE,
                entity_type="invoice",
                entity_id=invoice.id,
                payload={
                    "number": invoice.number,
                    "direction": invoice.direction,
                    "balance_due": float(invoice.balance_due),
                    "due_date": invoice.due_date.isoformat(),
                },
            )
            emitted += 1

        await session.commit()
    return emitted


async def _tick_cleanup() -> int:
    """Expire stale download grants and prune processed events."""
    async with SessionLocal() as session:
        await session.execute(
            update(DownloadGrant)
            .where(DownloadGrant.consumed_at.is_(None), DownloadGrant.expires_at < datetime.now(UTC))
            .values(consumed_at=datetime.now(UTC))
        )

        cutoff = datetime.now(UTC) - timedelta(days=90)
        result = await session.execute(
            select(EventLog.id).where(
                EventLog.processed_at.is_not(None), EventLog.created_at < cutoff
            ).limit(500)
        )
        stale_ids = [row[0] for row in result.all()]
        if stale_ids:
            from sqlalchemy import delete

            await session.execute(delete(EventLog).where(EventLog.id.in_(stale_ids)))

        await session.commit()
        return len(stale_ids)


_SLA_EVERY_TICKS = 20      # SLA sweeps are expensive; run them less often.
_CLEANUP_EVERY_TICKS = 240


async def _idle(stop_event: asyncio.Event | None) -> None:
    """Wait one poll interval, returning early if shutdown is requested."""
    if stop_event:
        with contextlib.suppress(TimeoutError):
            await asyncio.wait_for(stop_event.wait(), timeout=settings.automation_poll_seconds)
    else:
        await asyncio.sleep(settings.automation_poll_seconds)


async def run_forever(stop_event: asyncio.Event | None = None) -> None:
    """Main worker loop. Never lets one bad tick kill the loop."""
    logger.info("Automation worker started (poll=%ss)", settings.automation_poll_seconds)
    tick = 0

    while not (stop_event and stop_event.is_set()):
        tick += 1
        try:
            # Exactly one instance polls. A losing instance simply waits for the
            # next tick; without this, every replica delivers the same queued
            # email and creates the same follow-up task.
            async with advisory_lock(WORKER_LOCK) as leader:
                if not leader:
                    await _idle(stop_event)
                    continue

                processed = await _tick_events()
                resumed = await _tick_waiting()
                await _tick_retries()
                sent = await _tick_outbound()
                scheduled = await _tick_schedules()

                if tick % _SLA_EVERY_TICKS == 0:
                    await _tick_sla()
                if tick % _CLEANUP_EVERY_TICKS == 0:
                    await _tick_cleanup()

                if processed or resumed or sent or scheduled:
                    logger.debug(
                        "tick events=%s resumed=%s sent=%s scheduled=%s",
                        processed,
                        resumed,
                        sent,
                        scheduled,
                    )
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Automation tick failed; continuing")

        await _idle(stop_event)

    logger.info("Automation worker stopped")


async def run_once() -> dict[str, int]:
    """One full pass. Used by tests and by `python -m app.automation.worker`."""
    return {
        "events": await _tick_events(),
        "resumed": await _tick_waiting(),
        "outbound": await _tick_outbound(),
        "scheduled": await _tick_schedules(),
        "sla": await _tick_sla(),
    }


if __name__ == "__main__":  # pragma: no cover
    from app.core.logging import configure_logging

    configure_logging()
    asyncio.run(run_forever())
