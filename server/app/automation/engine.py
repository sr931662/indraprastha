"""Workflow engine: match events to workflows, then execute runs step by step.

Execution model
---------------
* Dispatch is *durable*. Matching an event creates `workflow_runs` rows; the
  work itself happens against those rows, so a crash mid-run resumes rather than
  losing or repeating completed steps.
* Each step records its input, output and error. An operator can always answer
  "what did this automation do, and why".
* A WAIT action parks the run with `resume_at`; the worker picks it back up.
* Rate limiting and cooldown are enforced per workflow so one misconfigured
  automation cannot flood the system.
"""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.automation.actions import get_handler
from app.automation.conditions import evaluate_conditions, render_config
from app.automation.events import _jsonable
from app.core.config import settings
from app.core.types import as_utc
from app.models.automation import (
    ActionKind,
    EventLog,
    RunStatus,
    Workflow,
    WorkflowRun,
    WorkflowRunStep,
)
from app.models.enums import TriggerKind

logger = logging.getLogger("app.automation.engine")


def build_context(event: EventLog, run_id: str | None = None) -> dict[str, Any]:
    """The template/condition context available to every action."""
    payload = event.payload or {}
    entity_id = str(event.entity_id) if event.entity_id else None

    return {
        "event": {
            "name": event.name,
            "entity_type": event.entity_type,
            "entity_id": entity_id,
            "payload": payload,
            "created_at": event.created_at.isoformat() if event.created_at else None,
        },
        # Three spellings of the same data, because workflow authors reach for
        # all three and a template that silently renders empty is the hardest
        # kind of automation bug to notice:
        #   {{event.payload.email}}  fully qualified
        #   {{payload.email}}        the common shorthand
        #   {{email}}                flattened
        "payload": payload,
        **payload,
        "entity_type": event.entity_type,
        "entity_id": entity_id,
        "run_id": run_id,
        "now": datetime.now(UTC).isoformat(),
    }


async def _within_rate_limit(session: AsyncSession, workflow: Workflow) -> tuple[bool, str]:
    if workflow.cooldown_seconds and workflow.last_run_at:
        elapsed = (datetime.now(UTC) - as_utc(workflow.last_run_at)).total_seconds()
        if elapsed < workflow.cooldown_seconds:
            return False, f"cooldown ({int(workflow.cooldown_seconds - elapsed)}s remaining)"

    if workflow.max_runs_per_hour:
        since = datetime.now(UTC) - timedelta(hours=1)
        result = await session.execute(
            select(func.count())
            .select_from(WorkflowRun)
            .where(WorkflowRun.workflow_id == workflow.id, WorkflowRun.created_at >= since)
        )
        if (result.scalar() or 0) >= workflow.max_runs_per_hour:
            return False, "hourly run limit reached"

    return True, ""


async def dispatch_event(session: AsyncSession, event: EventLog) -> list[WorkflowRun]:
    """Create a run for every active workflow whose trigger and conditions match."""
    if not settings.automation_enabled:
        return []

    result = await session.execute(
        select(Workflow).where(
            Workflow.is_active.is_(True),
            Workflow.trigger_kind == TriggerKind.EVENT,
            Workflow.trigger_event == event.name,
        )
    )
    workflows = result.scalars().unique().all()

    context = build_context(event)
    runs: list[WorkflowRun] = []

    for workflow in workflows:
        if not evaluate_conditions(workflow.conditions, context, workflow.condition_mode):
            continue

        allowed, reason = await _within_rate_limit(session, workflow)
        if not allowed:
            logger.info("Workflow %s skipped: %s", workflow.key, reason)
            continue

        run = WorkflowRun(
            workflow_id=workflow.id,
            event_id=event.id,
            status=RunStatus.PENDING,
            trigger_kind=TriggerKind.EVENT,
            context=_jsonable(context),
        )
        session.add(run)
        runs.append(run)

    event.processed_at = datetime.now(UTC)
    event.workflows_matched = len(runs)
    await session.flush()
    return runs


async def execute_run(session: AsyncSession, run: WorkflowRun) -> WorkflowRun:
    """Run every action in order, recording a step for each."""
    # Both collections are loaded explicitly rather than relied on.
    # `lazy="selectin"` only eager-loads on a query; a run reached by any other
    # path (a freshly flushed object, a retry, a resume) would emit its lazy
    # SELECT from inside this synchronous loop, where async SQLAlchemy cannot
    # follow it — the worker would then die on every tick with MissingGreenlet.
    workflow = await session.get(
        Workflow, run.workflow_id, options=[selectinload(Workflow.actions)]
    )
    await session.refresh(run, ["steps"])

    if workflow is None:
        run.status = RunStatus.FAILED
        run.error = "Workflow no longer exists"
        run.finished_at = datetime.now(UTC)
        return run

    run.status = RunStatus.RUNNING
    run.attempts += 1
    if run.started_at is None:
        run.started_at = datetime.now(UTC)
    await session.flush()

    context: dict[str, Any] = dict(run.context or {})
    context["run_id"] = str(run.id)

    # On resume, skip steps that already succeeded.
    completed = {
        step.position
        for step in run.steps
        if step.status in {RunStatus.SUCCEEDED, RunStatus.CANCELLED}
    }

    try:
        for action in workflow.actions:
            if not action.is_active or action.position in completed:
                continue

            step = WorkflowRunStep(
                run_id=run.id,
                action_id=action.id,
                position=action.position,
                kind=action.kind,
                status=RunStatus.RUNNING,
                started_at=datetime.now(UTC),
            )
            session.add(step)
            await session.flush()

            # Per-action conditions let one workflow branch without a DAG.
            if not evaluate_conditions(action.conditions, context, "all"):
                step.status = RunStatus.CANCELLED
                step.skipped_reason = "conditions not met"
                step.finished_at = datetime.now(UTC)
                await session.flush()
                continue

            handler = get_handler(action.kind)
            if handler is None:
                step.status = RunStatus.FAILED
                step.error = f"No handler registered for '{action.kind}'"
                step.finished_at = datetime.now(UTC)
                await session.flush()
                if not action.continue_on_error:
                    raise RuntimeError(step.error)
                continue

            rendered = render_config(action.config or {}, context)
            step.input = _jsonable(rendered)

            try:
                output = await handler(session, rendered, context)
                step.output = _jsonable(output or {})
                step.status = RunStatus.SUCCEEDED
                step.finished_at = datetime.now(UTC)

                # Later actions can reference earlier results.
                context.setdefault("steps", {})[str(action.position)] = step.output

                # WAIT parks the whole run rather than blocking a worker.
                if action.kind == ActionKind.WAIT:
                    seconds = float(output.get("resume_in_seconds", 0) or 0)
                    if seconds > 0:
                        run.status = RunStatus.WAITING
                        run.resume_at = datetime.now(UTC) + timedelta(seconds=seconds)
                        run.context = _jsonable(context)
                        await session.flush()
                        return run

            except Exception as exc:
                logger.exception("Action %s failed in workflow %s", action.kind, workflow.key)
                step.status = RunStatus.FAILED
                step.error = str(exc)
                step.finished_at = datetime.now(UTC)
                await session.flush()
                if not action.continue_on_error:
                    raise

            await session.flush()

        run.status = RunStatus.SUCCEEDED
        run.error = None

    except Exception as exc:
        run.status = RunStatus.FAILED
        run.error = str(exc)
        workflow.failure_count += 1

    run.finished_at = datetime.now(UTC)
    run.context = _jsonable(context)
    workflow.last_run_at = datetime.now(UTC)
    workflow.run_count += 1
    await session.flush()
    return run


async def process_event(session: AsyncSession, event: EventLog) -> list[WorkflowRun]:
    """Dispatch then immediately execute — used inline and by the worker."""
    runs = await dispatch_event(session, event)
    for run in runs:
        await execute_run(session, run)
    return runs


async def process_pending(session: AsyncSession, limit: int = 50) -> int:
    """Pick up events nobody has dispatched yet (e.g. emitted before startup)."""
    result = await session.execute(
        select(EventLog)
        .where(EventLog.processed_at.is_(None))
        .order_by(EventLog.created_at)
        .limit(limit)
    )
    events = result.scalars().all()
    for event in events:
        await process_event(session, event)
    return len(events)


async def resume_waiting_runs(session: AsyncSession, limit: int = 50) -> int:
    """Continue runs whose WAIT has elapsed."""
    now = datetime.now(UTC)
    result = await session.execute(
        select(WorkflowRun)
        .where(WorkflowRun.status == RunStatus.WAITING, WorkflowRun.resume_at <= now)
        .limit(limit)
    )
    runs = result.scalars().unique().all()
    for run in runs:
        run.resume_at = None
        await execute_run(session, run)
    return len(runs)


async def retry_failed_runs(session: AsyncSession, limit: int = 20) -> int:
    """Retry transient failures up to the configured attempt ceiling."""
    result = await session.execute(
        select(WorkflowRun)
        .where(
            WorkflowRun.status == RunStatus.FAILED,
            WorkflowRun.attempts < settings.automation_max_attempts,
        )
        .order_by(WorkflowRun.created_at)
        .limit(limit)
    )
    runs = result.scalars().unique().all()
    for run in runs:
        await execute_run(session, run)
    return len(runs)


async def trigger_manual(
    session: AsyncSession, workflow: Workflow, payload: dict[str, Any] | None = None
) -> WorkflowRun:
    """Run a workflow on demand — used for testing an automation from the admin."""
    event = EventLog(
        name=workflow.trigger_event or "manual.trigger",
        payload=_jsonable(payload or {}),
        processed_at=datetime.now(UTC),
        workflows_matched=1,
    )
    session.add(event)
    await session.flush()

    run = WorkflowRun(
        workflow_id=workflow.id,
        event_id=event.id,
        status=RunStatus.PENDING,
        trigger_kind=TriggerKind.MANUAL,
        context=_jsonable(build_context(event)),
    )
    session.add(run)
    await session.flush()
    return await execute_run(session, run)
