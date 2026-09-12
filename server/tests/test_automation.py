"""Automation engine.

The worker is disabled in tests, so these drive it explicitly with `run_once()`.
That makes the assertions deterministic instead of racing a poll interval.

The templating tests exist because a workflow whose placeholders resolve to
nothing still reports `succeeded`: the run is green, the step is green, and the
client receives an email with an empty subject. Only asserting on the rendered
text catches it.
"""

from __future__ import annotations

import httpx
import pytest
from sqlalchemy import select

from app.automation.worker import run_once
from app.core.database import SessionLocal
from app.models.automation import OutboundMessage, WorkflowRun
from app.models.crm import Task
from app.models.enums import RunStatus

pytestmark = pytest.mark.anyio


async def test_enquiry_runs_the_acknowledgement_workflow(client: httpx.AsyncClient) -> None:
    submitted = await client.post(
        "/api/enquiries",
        json={
            "name": "Rohit Sharma",
            "email": "rohit@example.com",
            "phone": "+91 98100 77777",
            "enquiryType": "Turn-Key Project",
            "budget": "5 Cr+",
            "message": "We want to develop a 30-villa gated enclave near Gurugram.",
        },
    )
    reference = submitted.json()["reference"]

    await run_once()

    # The worker commits from its own sessions, so assertions read through a
    # fresh one rather than a transaction opened before the work happened.
    async with SessionLocal() as session:
        runs = (
            await session.execute(
                select(WorkflowRun).order_by(WorkflowRun.created_at.desc()).limit(5)
            )
        ).scalars().unique().all()
        assert runs, "the lead.created event should have triggered at least one run"
        assert any(run.status == RunStatus.SUCCEEDED for run in runs)

        # ---- the email actually says something
        message = (
            await session.execute(
                select(OutboundMessage)
                .where(OutboundMessage.to_address == "rohit@example.com")
                .order_by(OutboundMessage.created_at.desc())
                .limit(1)
            )
        ).scalar_one_or_none()

        assert message is not None, "an acknowledgement should have been queued"
        assert message.subject, "a queued email with an empty subject is a broken template"
        assert reference in message.subject
        assert "Rohit Sharma" in message.body
        assert "{{" not in message.subject and "{{" not in message.body

        # ---- the task actually names the person
        # Scoped by this enquiry's reference: other tests create leads too, and
        # "most recent task" would silently assert against one of theirs.
        task = (
            await session.execute(
                select(Task)
                .where(Task.entity_type == "lead", Task.description.contains(reference))
                .limit(1)
            )
        ).scalar_one_or_none()

        assert task is not None
        assert "Rohit Sharma" in task.title
        assert "Turn-Key Project" in task.title
        assert task.due_at is not None, "a first-contact task without a deadline is not an SLA"


async def test_context_exposes_every_placeholder_spelling() -> None:
    """All three spellings must resolve, because authors use all three."""
    from types import SimpleNamespace

    from app.automation.conditions import render_template
    from app.automation.engine import build_context

    event = SimpleNamespace(
        name="lead.created",
        entity_type="lead",
        entity_id=None,
        payload={"email": "someone@example.com"},
        created_at=None,
    )
    context = build_context(event)

    for template in ("{{event.payload.email}}", "{{payload.email}}", "{{email}}"):
        assert render_template(template, context) == "someone@example.com", template


async def test_conditions_gate_a_workflow(client: httpx.AsyncClient) -> None:
    """A low-scoring lead must not trigger the high-value escalation."""
    await client.post(
        "/api/enquiries",
        json={
            "name": "Small Job",
            "email": "small@example.com",
            "phone": "+91 98100 88888",
            "enquiryType": "General Enquiry",
            "message": "Just asking a general question about your studio hours.",
        },
    )
    await run_once()

    from app.models.automation import Notification

    async with SessionLocal() as session:
        notifications = (
            await session.execute(
                select(Notification).where(Notification.title.like("%Small Job%"))
            )
        ).scalars().all()
    assert not notifications, "a general enquiry should not escalate as high-value"


async def test_unknown_placeholders_render_empty_not_literal() -> None:
    from app.automation.conditions import render_template

    assert render_template("Hello {{nope.missing}}!", {}) == "Hello !"


async def test_conditions_never_evaluate_arbitrary_text() -> None:
    """Conditions are structured data; there is no expression evaluator."""
    from app.automation.conditions import evaluate_condition

    hostile = {
        "field": "__class__.__init__.__globals__",
        "operator": "eq",
        "value": "anything",
    }
    assert evaluate_condition(hostile, {"a": 1}) is False


async def test_worker_tick_is_idempotent(client: httpx.AsyncClient) -> None:
    """A second pass must not re-send what the first already delivered."""
    await client.post(
        "/api/enquiries",
        json={
            "name": "Idempotent Check",
            "email": "idem@example.com",
            "phone": "+91 98100 99999",
            "enquiryType": "Architecture",
            "message": "Checking that a second worker pass does not duplicate work.",
        },
    )
    await run_once()

    async def count_messages() -> int:
        async with SessionLocal() as session:
            rows = await session.execute(
                select(OutboundMessage).where(OutboundMessage.to_address == "idem@example.com")
            )
            return len(rows.scalars().all())

    first = await count_messages()
    await run_once()
    second = await count_messages()

    assert first >= 1
    assert first == second, "a processed event must not be dispatched twice"
