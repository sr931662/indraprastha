"""Automation: workflows that react to domain events, schedules or webhooks.

A workflow is `trigger -> conditions -> ordered actions`. Every run is recorded
step by step, so an operator can see exactly what fired, what it did, and why a
step failed — automation you cannot audit is automation you cannot trust.

Durability model: runs are rows, not in-memory tasks. A restart mid-run resumes
from the last completed step rather than losing or repeating work.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.types import GUID, JSONType, TimestampMixin, UUIDMixin
from app.models.enums import ActionKind, RunStatus, TriggerKind


class EventLog(UUIDMixin, TimestampMixin, Base):
    """Every domain event the application emits.

    Doubles as the automation inbox and as a forensic record — `processed_at`
    marks when the engine finished dispatching it.
    """

    __tablename__ = "event_log"
    __table_args__ = (Index("ix_event_log_name_created", "name", "created_at"),)

    name: Mapped[str] = mapped_column(String(80), index=True)   # e.g. "lead.created"
    entity_type: Mapped[str | None] = mapped_column(String(60), index=True, default=None)
    entity_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), index=True, default=None)

    payload: Mapped[dict] = mapped_column(JSONType, default=dict)
    actor_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)
    request_id: Mapped[str | None] = mapped_column(String(64), default=None)

    processed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, index=True
    )
    workflows_matched: Mapped[int] = mapped_column(Integer, default=0)


class Workflow(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "workflows"

    key: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160))
    description: Mapped[str | None] = mapped_column(Text, default=None)

    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    is_system: Mapped[bool] = mapped_column(Boolean, default=False)

    trigger_kind: Mapped[str] = mapped_column(String(20), default=TriggerKind.EVENT, index=True)
    # For EVENT: the event name. For SCHEDULE: a cron-ish spec. For WEBHOOK: a slug.
    trigger_event: Mapped[str | None] = mapped_column(String(80), index=True, default=None)
    trigger_config: Mapped[dict] = mapped_column(JSONType, default=dict)

    # [{field, operator, value}] — ALL must hold (AND) unless `condition_mode` is "any".
    conditions: Mapped[list] = mapped_column(JSONType, default=list)
    condition_mode: Mapped[str] = mapped_column(String(10), default="all")

    # Guards against a misconfigured workflow flooding the system.
    max_runs_per_hour: Mapped[int] = mapped_column(Integer, default=200)
    cooldown_seconds: Mapped[int] = mapped_column(Integer, default=0)

    last_run_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    run_count: Mapped[int] = mapped_column(Integer, default=0)
    failure_count: Mapped[int] = mapped_column(Integer, default=0)

    created_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)

    actions: Mapped[list[WorkflowAction]] = relationship(
        back_populates="workflow",
        cascade="all, delete-orphan",
        order_by="WorkflowAction.position",
        lazy="selectin",
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Workflow {self.key}>"


class WorkflowAction(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "workflow_actions"

    workflow_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("workflows.id", ondelete="CASCADE"), index=True
    )
    position: Mapped[int] = mapped_column(Integer, default=0)

    kind: Mapped[str] = mapped_column(String(40), default=ActionKind.CREATE_TASK)
    name: Mapped[str] = mapped_column(String(160), default="")
    # Action-specific settings; templated strings may reference {{event.*}}.
    config: Mapped[dict] = mapped_column(JSONType, default=dict)

    # Per-action conditions, evaluated in addition to the workflow's.
    conditions: Mapped[list] = mapped_column(JSONType, default=list)
    # If false, a failure stops the run; if true, the run carries on.
    continue_on_error: Mapped[bool] = mapped_column(Boolean, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    workflow: Mapped[Workflow] = relationship(back_populates="actions")


class WorkflowRun(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "workflow_runs"
    __table_args__ = (Index("ix_runs_status_created", "status", "created_at"),)

    workflow_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("workflows.id", ondelete="CASCADE"), index=True
    )
    event_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("event_log.id", ondelete="SET NULL"), index=True, default=None
    )

    status: Mapped[str] = mapped_column(String(20), default=RunStatus.PENDING, index=True)
    trigger_kind: Mapped[str] = mapped_column(String(20), default=TriggerKind.EVENT)

    # The event payload plus anything actions add — the template context.
    context: Mapped[dict] = mapped_column(JSONType, default=dict)

    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    # Set by a WAIT action; the scheduler resumes the run after this time.
    resume_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, index=True
    )

    attempts: Mapped[int] = mapped_column(Integer, default=0)
    error: Mapped[str | None] = mapped_column(Text, default=None)

    steps: Mapped[list[WorkflowRunStep]] = relationship(
        back_populates="run",
        cascade="all, delete-orphan",
        order_by="WorkflowRunStep.position",
        lazy="selectin",
    )

    @property
    def duration_ms(self) -> float | None:
        if not self.started_at or not self.finished_at:
            return None
        return (self.finished_at - self.started_at).total_seconds() * 1000


class WorkflowRunStep(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "workflow_run_steps"

    run_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("workflow_runs.id", ondelete="CASCADE"), index=True
    )
    action_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)

    position: Mapped[int] = mapped_column(Integer, default=0)
    kind: Mapped[str] = mapped_column(String(40))
    status: Mapped[str] = mapped_column(String(20), default=RunStatus.PENDING, index=True)

    # What the action actually did — the audit trail operators read.
    input: Mapped[dict] = mapped_column(JSONType, default=dict)
    output: Mapped[dict] = mapped_column(JSONType, default=dict)
    error: Mapped[str | None] = mapped_column(Text, default=None)

    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    skipped_reason: Mapped[str | None] = mapped_column(String(200), default=None)

    run: Mapped[WorkflowRun] = relationship(back_populates="steps")


class Notification(UUIDMixin, TimestampMixin, Base):
    """In-app notification, usually produced by a NOTIFY_USER action."""

    __tablename__ = "notifications"
    __table_args__ = (Index("ix_notifications_user_read", "user_id", "read_at"),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str | None] = mapped_column(Text, default=None)
    level: Mapped[str] = mapped_column(String(20), default="info")
    link: Mapped[str | None] = mapped_column(String(400), default=None)

    entity_type: Mapped[str | None] = mapped_column(String(40), default=None)
    entity_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)

    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    workflow_run_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)


class OutboundMessage(UUIDMixin, TimestampMixin, Base):
    """Queued email/SMS.

    Nothing is sent inline during a request: messages are queued here and picked
    up by the worker, so a provider outage never fails a user's form submission.
    """

    __tablename__ = "outbound_messages"
    __table_args__ = (Index("ix_outbound_status_created", "status", "created_at"),)

    channel: Mapped[str] = mapped_column(String(20), default="email", index=True)
    to_address: Mapped[str] = mapped_column(String(300), index=True)
    cc: Mapped[list] = mapped_column(JSONType, default=list)
    subject: Mapped[str] = mapped_column(String(300), default="")
    body: Mapped[str] = mapped_column(Text, default="")
    template_key: Mapped[str | None] = mapped_column(String(80), default=None)
    template_context: Mapped[dict] = mapped_column(JSONType, default=dict)

    status: Mapped[str] = mapped_column(String(20), default="queued", index=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    error: Mapped[str | None] = mapped_column(Text, default=None)

    entity_type: Mapped[str | None] = mapped_column(String(40), default=None)
    entity_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)
    workflow_run_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)


class EmailTemplate(UUIDMixin, TimestampMixin, Base):
    """Editable message template — marketing can change copy without a deploy."""

    __tablename__ = "email_templates"

    key: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160))
    subject: Mapped[str] = mapped_column(String(300))
    body: Mapped[str] = mapped_column(Text)
    description: Mapped[str | None] = mapped_column(String(400), default=None)
    # Documented placeholders, surfaced in the admin editor.
    variables: Mapped[list] = mapped_column(JSONType, default=list)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class WebhookEndpoint(UUIDMixin, TimestampMixin, Base):
    """Outbound subscription so third parties can react to our events."""

    __tablename__ = "webhook_endpoints"

    name: Mapped[str] = mapped_column(String(160))
    url: Mapped[str] = mapped_column(String(600))
    secret: Mapped[str] = mapped_column(String(120))
    events: Mapped[list] = mapped_column(JSONType, default=list)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    failure_count: Mapped[int] = mapped_column(Integer, default=0)
    last_success_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    last_failure_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
