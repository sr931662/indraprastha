"""Automation schemas: workflows, actions, runs, templates, notifications."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field, model_validator

from app.models.enums import ActionKind, ConditionOperator, RunStatus, TriggerKind
from app.schemas.common import ORMModel


class Condition(BaseModel):
    """A structured condition.

    Structured rather than an expression string because the alternative is
    `eval` on user input. The engine walks these; there is no code path that
    executes text an admin typed.
    """

    field: str = Field(min_length=1, max_length=120)
    operator: ConditionOperator = ConditionOperator.EQ
    value: Any = None

    @model_validator(mode="after")
    def _value_required(self) -> Condition:
        unary = {ConditionOperator.IS_SET, ConditionOperator.IS_EMPTY}
        if self.operator not in unary and self.value is None:
            raise ValueError(f"Operator '{self.operator}' needs a value.")
        return self


class WorkflowActionIn(BaseModel):
    kind: ActionKind
    name: str = Field("", max_length=160)
    config: dict[str, Any] = {}
    conditions: list[Condition] = []
    continue_on_error: bool = False
    is_active: bool = True
    position: int = 0


class WorkflowActionOut(ORMModel):
    id: uuid.UUID
    position: int
    kind: str
    name: str
    config: dict[str, Any] = {}
    conditions: list = []
    continue_on_error: bool
    is_active: bool


class WorkflowOut(ORMModel):
    id: uuid.UUID
    key: str
    name: str
    description: str | None = None
    is_active: bool
    is_system: bool
    trigger_kind: str
    trigger_event: str | None = None
    trigger_config: dict = {}
    conditions: list = []
    condition_mode: str
    max_runs_per_hour: int
    cooldown_seconds: int
    last_run_at: datetime | None = None
    run_count: int
    failure_count: int
    actions: list[WorkflowActionOut] = []
    created_at: datetime


class WorkflowCreate(BaseModel):
    key: str = Field(min_length=2, max_length=80, pattern=r"^[a-z0-9][a-z0-9._-]*$")
    name: str = Field(min_length=2, max_length=160)
    description: str | None = None
    trigger_kind: TriggerKind = TriggerKind.EVENT
    trigger_event: str | None = Field(None, max_length=80)
    trigger_config: dict = {}
    conditions: list[Condition] = []
    condition_mode: str = Field("all", pattern=r"^(all|any)$")
    max_runs_per_hour: int = Field(200, ge=1, le=10_000)
    cooldown_seconds: int = Field(0, ge=0, le=86_400)
    is_active: bool = True
    actions: list[WorkflowActionIn] = []

    @model_validator(mode="after")
    def _event_trigger_needs_event(self) -> WorkflowCreate:
        if self.trigger_kind == TriggerKind.EVENT and not self.trigger_event:
            raise ValueError("An event-triggered workflow must name its trigger event.")
        if self.trigger_kind == TriggerKind.SCHEDULE and not self.trigger_config.get("cron"):
            raise ValueError("A scheduled workflow needs a 'cron' entry in trigger_config.")
        return self


class WorkflowUpdate(BaseModel):
    name: str | None = Field(None, max_length=160)
    description: str | None = None
    is_active: bool | None = None
    trigger_event: str | None = Field(None, max_length=80)
    trigger_config: dict | None = None
    conditions: list[Condition] | None = None
    condition_mode: str | None = Field(None, pattern=r"^(all|any)$")
    max_runs_per_hour: int | None = Field(None, ge=1, le=10_000)
    cooldown_seconds: int | None = Field(None, ge=0, le=86_400)
    actions: list[WorkflowActionIn] | None = None


class RunStepOut(ORMModel):
    id: uuid.UUID
    position: int
    kind: str
    status: str
    input: dict = {}
    output: dict = {}
    error: str | None = None
    skipped_reason: str | None = None
    started_at: datetime | None = None
    finished_at: datetime | None = None


class RunOut(ORMModel):
    id: uuid.UUID
    workflow_id: uuid.UUID
    event_id: uuid.UUID | None = None
    status: str
    trigger_kind: str
    context: dict = {}
    started_at: datetime | None = None
    finished_at: datetime | None = None
    resume_at: datetime | None = None
    attempts: int
    error: str | None = None
    steps: list[RunStepOut] = []
    created_at: datetime


class RunFilter(BaseModel):
    status: RunStatus | None = None
    workflow_id: uuid.UUID | None = None


class ManualTrigger(BaseModel):
    """Fire a workflow by hand — used for testing and for `manual` triggers."""

    context: dict[str, Any] = {}
    entity_type: str | None = Field(None, max_length=60)
    entity_id: uuid.UUID | None = None


class WorkflowTestResult(BaseModel):
    matched: bool
    reason: str
    run_id: uuid.UUID | None = None


class EventOut(ORMModel):
    id: uuid.UUID
    name: str
    entity_type: str | None = None
    entity_id: uuid.UUID | None = None
    payload: dict = {}
    processed_at: datetime | None = None
    workflows_matched: int
    created_at: datetime


class EmailTemplateOut(ORMModel):
    id: uuid.UUID
    key: str
    name: str
    subject: str
    body: str
    description: str | None = None
    variables: list = []
    is_active: bool


class EmailTemplateIn(BaseModel):
    key: str = Field(min_length=2, max_length=80)
    name: str = Field(min_length=2, max_length=160)
    subject: str = Field(min_length=1, max_length=300)
    body: str = Field(min_length=1)
    description: str | None = Field(None, max_length=400)
    variables: list[str] = []
    is_active: bool = True


class OutboundMessageOut(ORMModel):
    id: uuid.UUID
    channel: str
    to_address: str
    subject: str
    status: str
    attempts: int
    sent_at: datetime | None = None
    error: str | None = None
    template_key: str | None = None
    created_at: datetime


class NotificationOut(ORMModel):
    id: uuid.UUID
    title: str
    body: str | None = None
    level: str
    link: str | None = None
    entity_type: str | None = None
    entity_id: uuid.UUID | None = None
    read_at: datetime | None = None
    created_at: datetime


class WebhookEndpointOut(ORMModel):
    id: uuid.UUID
    name: str
    url: str
    events: list = []
    is_active: bool
    failure_count: int
    last_success_at: datetime | None = None
    last_failure_at: datetime | None = None


class WebhookEndpointIn(BaseModel):
    """Outbound webhooks must be registered here first.

    The `http_webhook` action can only call a registered endpoint, which is what
    stops a workflow from being turned into an SSRF primitive against internal
    services.
    """

    name: str = Field(min_length=2, max_length=160)
    url: str = Field(min_length=8, max_length=600, pattern=r"^https://")
    events: list[str] = []
    is_active: bool = True
