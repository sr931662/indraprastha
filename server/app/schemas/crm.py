"""CRM schemas: leads, deals, pipelines, activities, tasks, applications."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, EmailStr, Field

from app.models.enums import ActivityKind, ApplicationStage, DealStatus, LeadStatus
from app.schemas.common import ORMModel


# ------------------------------------------------------------------ contacts
class CompanyOut(ORMModel):
    id: uuid.UUID
    name: str
    industry: str | None = None
    website: str | None = None
    phone: str | None = None
    email: str | None = None
    gstin: str | None = None
    owner_id: uuid.UUID | None = None
    created_at: datetime


class CompanyCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    legal_name: str | None = Field(None, max_length=250)
    industry: str | None = Field(None, max_length=120)
    website: str | None = Field(None, max_length=300)
    phone: str | None = Field(None, max_length=40)
    email: EmailStr | None = None
    gstin: str | None = Field(None, max_length=20)
    pan: str | None = Field(None, max_length=12)
    billing_address: dict = {}
    owner_id: uuid.UUID | None = None
    notes: str | None = None


class ContactOut(ORMModel):
    id: uuid.UUID
    first_name: str
    last_name: str | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    company_id: uuid.UUID | None = None
    owner_id: uuid.UUID | None = None
    marketing_opt_in: bool
    created_at: datetime


class ContactCreate(BaseModel):
    first_name: str = Field(min_length=1, max_length=120)
    last_name: str | None = Field(None, max_length=120)
    email: EmailStr | None = None
    phone: str | None = Field(None, max_length=40)
    job_title: str | None = Field(None, max_length=120)
    company_id: uuid.UUID | None = None
    owner_id: uuid.UUID | None = None
    marketing_opt_in: bool = False


# --------------------------------------------------------------------- leads
class LeadDocumentOut(ORMModel):
    id: uuid.UUID
    original_filename: str
    mime_type: str
    size_bytes: int


class LeadOut(ORMModel):
    id: uuid.UUID
    reference: str
    name: str
    email: str
    phone: str
    company_name: str | None = None
    enquiry_type: str
    project_type: str | None = None
    budget_band: str | None = None
    message: str
    source: str
    interest_ref: str | None = None
    status: str
    score: int
    owner_id: uuid.UUID | None = None
    first_response_due_at: datetime | None = None
    first_responded_at: datetime | None = None
    converted_at: datetime | None = None
    created_at: datetime
    source_detail: str | None = None
    utm: dict = {}
    meta: dict = {}
    documents: list[LeadDocumentOut] = []


class LeadUpdate(BaseModel):
    status: LeadStatus | None = None
    owner_id: uuid.UUID | None = None
    score: int | None = Field(None, ge=0, le=100)
    budget_band: str | None = Field(None, max_length=40)
    project_type: str | None = Field(None, max_length=80)


class LeadConvert(BaseModel):
    """Turn a qualified lead into a deal. Value is estimated, not final."""

    title: str | None = Field(None, max_length=220)
    value: Decimal = Field(0, ge=0)
    pipeline_key: str | None = None
    expected_close_on: date | None = None
    owner_id: uuid.UUID | None = None


# --------------------------------------------------------------------- deals
class StageOut(ORMModel):
    id: uuid.UUID
    key: str
    name: str
    position: int
    probability: int
    is_won: bool
    is_lost: bool
    stale_after_days: int


class PipelineOut(ORMModel):
    id: uuid.UUID
    key: str
    name: str
    is_default: bool
    stages: list[StageOut] = []


class DealOut(ORMModel):
    id: uuid.UUID
    reference: str
    title: str
    pipeline_id: uuid.UUID
    stage_id: uuid.UUID
    status: str
    value: Decimal
    currency: str
    probability: int
    expected_close_on: date | None = None
    closed_at: datetime | None = None
    lost_reason: str | None = None
    company_id: uuid.UUID | None = None
    contact_id: uuid.UUID | None = None
    lead_id: uuid.UUID | None = None
    owner_id: uuid.UUID | None = None
    last_activity_at: datetime | None = None
    created_at: datetime


class DealCreate(BaseModel):
    title: str = Field(min_length=2, max_length=220)
    value: Decimal = Field(0, ge=0)
    pipeline_key: str | None = None
    stage_key: str | None = None
    expected_close_on: date | None = None
    company_id: uuid.UUID | None = None
    contact_id: uuid.UUID | None = None
    owner_id: uuid.UUID | None = None


class DealUpdate(BaseModel):
    title: str | None = Field(None, max_length=220)
    value: Decimal | None = Field(None, ge=0)
    expected_close_on: date | None = None
    owner_id: uuid.UUID | None = None
    probability: int | None = Field(None, ge=0, le=100)


class DealMove(BaseModel):
    """Stage transitions carry a reason so the lost-reason field is never blank."""

    stage_key: str
    lost_reason: str | None = Field(None, max_length=300)


class PipelineSummary(BaseModel):
    stages: list[dict]
    total_open_value: Decimal
    weighted_value: Decimal
    won_this_month: int
    open_count: int


# ---------------------------------------------------------------- activities
class ActivityOut(ORMModel):
    id: uuid.UUID
    kind: str
    subject: str
    body: str | None = None
    entity_type: str
    entity_id: uuid.UUID
    deal_id: uuid.UUID | None = None
    actor_label: str
    occurred_at: datetime | None = None
    duration_minutes: int | None = None
    outcome: str | None = None


class ActivityCreate(BaseModel):
    kind: ActivityKind = ActivityKind.NOTE
    subject: str = Field(min_length=2, max_length=250)
    body: str | None = None
    entity_type: str = Field(max_length=40)
    entity_id: uuid.UUID
    occurred_at: datetime | None = None
    duration_minutes: int | None = Field(None, ge=0, le=1440)
    outcome: str | None = Field(None, max_length=200)


# --------------------------------------------------------------------- tasks
class TaskOut(ORMModel):
    id: uuid.UUID
    title: str
    description: str | None = None
    priority: str
    entity_type: str | None = None
    entity_id: uuid.UUID | None = None
    assignee_id: uuid.UUID | None = None
    due_at: datetime | None = None
    completed_at: datetime | None = None
    workflow_run_id: uuid.UUID | None = None
    created_at: datetime


class TaskCreate(BaseModel):
    title: str = Field(min_length=2, max_length=250)
    description: str | None = None
    priority: str = Field("normal", max_length=20)
    entity_type: str | None = Field(None, max_length=40)
    entity_id: uuid.UUID | None = None
    assignee_id: uuid.UUID | None = None
    due_at: datetime | None = None


class TaskUpdate(BaseModel):
    title: str | None = Field(None, max_length=250)
    description: str | None = None
    priority: str | None = Field(None, max_length=20)
    assignee_id: uuid.UUID | None = None
    due_at: datetime | None = None
    completed: bool | None = None


# -------------------------------------------------------------- applications
class ApplicationOut(ORMModel):
    id: uuid.UUID
    reference: str
    job_id: uuid.UUID
    name: str
    email: str
    phone: str
    experience: str
    portfolio_url: str | None = None
    cover_note: str | None = None
    stage: str
    rating: int | None = None
    reviewer_id: uuid.UUID | None = None
    reviewed_at: datetime | None = None
    rejection_reason: str | None = None
    created_at: datetime


class ApplicationUpdate(BaseModel):
    stage: ApplicationStage | None = None
    rating: int | None = Field(None, ge=1, le=5)
    reviewer_id: uuid.UUID | None = None
    rejection_reason: str | None = Field(None, max_length=300)


class SubscriberOut(ORMModel):
    id: uuid.UUID
    email: str
    is_active: bool
    source: str
    confirmed_at: datetime | None = None
    unsubscribed_at: datetime | None = None
    created_at: datetime


class DealStatusFilter(BaseModel):
    status: DealStatus | None = None
