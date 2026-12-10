"""CRM: enquiries become leads, leads become deals, deals move through a pipeline.

Flow this models:
  website enquiry  ->  Lead (scored, assigned, SLA-tracked)
                   ->  qualified  ->  Deal on a Pipeline
                   ->  Activities + Tasks throughout
                   ->  won  ->  ERP project / licence order
"""

from __future__ import annotations

import uuid
from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.types import (
    GUID,
    JSONType,
    SoftDeleteMixin,
    TimestampMixin,
    UUIDMixin,
    as_utc,
    utc_now,
)
from app.models.enums import (
    ActivityKind,
    ApplicationStage,
    DealStatus,
    LeadSource,
    LeadStatus,
)


class Company(UUIDMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "companies"

    name: Mapped[str] = mapped_column(String(200), index=True)
    legal_name: Mapped[str | None] = mapped_column(String(250), default=None)
    industry: Mapped[str | None] = mapped_column(String(120), index=True, default=None)
    website: Mapped[str | None] = mapped_column(String(300), default=None)
    phone: Mapped[str | None] = mapped_column(String(40), default=None)
    email: Mapped[str | None] = mapped_column(String(200), default=None)

    gstin: Mapped[str | None] = mapped_column(String(20), index=True, default=None)
    pan: Mapped[str | None] = mapped_column(String(12), default=None)

    billing_address: Mapped[dict] = mapped_column(JSONType, default=dict)
    shipping_address: Mapped[dict] = mapped_column(JSONType, default=dict)

    owner_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), index=True, default=None
    )
    notes: Mapped[str | None] = mapped_column(Text, default=None)

    contacts: Mapped[list[Contact]] = relationship(
        back_populates="company", cascade="all, delete-orphan", lazy="selectin"
    )


class Contact(UUIDMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "contacts"
    __table_args__ = (Index("ix_contacts_email_phone", "email", "phone"),)

    first_name: Mapped[str] = mapped_column(String(120))
    last_name: Mapped[str | None] = mapped_column(String(120), default=None)
    email: Mapped[str | None] = mapped_column(String(200), index=True, default=None)
    phone: Mapped[str | None] = mapped_column(String(40), index=True, default=None)
    job_title: Mapped[str | None] = mapped_column(String(120), default=None)

    company_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("companies.id", ondelete="SET NULL"), index=True, default=None
    )
    owner_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), index=True, default=None
    )

    address: Mapped[dict] = mapped_column(JSONType, default=dict)
    tags: Mapped[list] = mapped_column(JSONType, default=list)
    # Marketing consent — required before any campaign email.
    marketing_opt_in: Mapped[bool] = mapped_column(Boolean, default=False)

    company: Mapped[Company | None] = relationship(back_populates="contacts", lazy="joined")

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip() if self.last_name else self.first_name


class Lead(UUIDMixin, TimestampMixin, SoftDeleteMixin, Base):
    """An enquiry that has not yet been qualified into a deal."""

    __tablename__ = "leads"
    __table_args__ = (Index("ix_leads_status_created", "status", "created_at"),)

    reference: Mapped[str] = mapped_column(String(30), unique=True, index=True)

    name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(200), index=True)
    phone: Mapped[str] = mapped_column(String(40), index=True)
    company_name: Mapped[str | None] = mapped_column(String(200), default=None)

    enquiry_type: Mapped[str] = mapped_column(String(60), index=True)
    project_type: Mapped[str | None] = mapped_column(String(80), index=True, default=None)
    budget_band: Mapped[str | None] = mapped_column(String(40), default=None)
    message: Mapped[str] = mapped_column(Text, default="")

    source: Mapped[str] = mapped_column(String(40), default=LeadSource.WEBSITE, index=True)
    source_detail: Mapped[str | None] = mapped_column(String(200), default=None)
    # What they were looking at — slug of a turnkey project or floor plan.
    interest_ref: Mapped[str | None] = mapped_column(String(180), index=True, default=None)

    status: Mapped[str] = mapped_column(String(30), default=LeadStatus.NEW, index=True)
    score: Mapped[int] = mapped_column(Integer, default=0, index=True)

    owner_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), index=True, default=None
    )
    contact_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("contacts.id", ondelete="SET NULL"), default=None
    )

    # First-response SLA — the single most predictive metric in this business.
    first_response_due_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, index=True
    )
    first_responded_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None
    )
    converted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)

    utm: Mapped[dict] = mapped_column(JSONType, default=dict)
    # Journey-specific answers: designation, project location, site visit…
    meta: Mapped[dict] = mapped_column(JSONType, default=dict)

    # Minted in the browser, one per form. Makes a double submit harmless, and
    # is the only thing that can attach a document to this lead afterwards.
    submission_id: Mapped[str | None] = mapped_column(
        String(40), unique=True, index=True, default=None
    )

    documents: Mapped[list[LeadDocument]] = relationship(
        back_populates="lead", cascade="all, delete-orphan", lazy="selectin"
    )

    @property
    def sla_breached(self) -> bool:
        if self.first_responded_at or not self.first_response_due_at:
            return False
        return utc_now() > as_utc(self.first_response_due_at)


class LeadDocument(UUIDMixin, TimestampMixin, Base):
    """A file sent with an enquiry. Private: there is no public URL for one."""

    __tablename__ = "lead_documents"

    lead_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("leads.id", ondelete="CASCADE"), index=True
    )
    original_filename: Mapped[str] = mapped_column(String(255))
    storage_path: Mapped[str] = mapped_column(String(400))
    mime_type: Mapped[str] = mapped_column(String(120))
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)

    lead: Mapped[Lead] = relationship(back_populates="documents")


class Pipeline(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "pipelines"

    key: Mapped[str] = mapped_column(String(60), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)

    stages: Mapped[list[PipelineStage]] = relationship(
        back_populates="pipeline",
        cascade="all, delete-orphan",
        order_by="PipelineStage.position",
        lazy="selectin",
    )


class PipelineStage(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "pipeline_stages"

    pipeline_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("pipelines.id", ondelete="CASCADE"), index=True
    )
    key: Mapped[str] = mapped_column(String(60), index=True)
    name: Mapped[str] = mapped_column(String(120))
    position: Mapped[int] = mapped_column(Integer, default=0)
    # Default probability used for the weighted forecast.
    probability: Mapped[int] = mapped_column(Integer, default=10)
    is_won: Mapped[bool] = mapped_column(Boolean, default=False)
    is_lost: Mapped[bool] = mapped_column(Boolean, default=False)
    # Deals idle longer than this are flagged as stale by automation.
    stale_after_days: Mapped[int] = mapped_column(Integer, default=14)

    pipeline: Mapped[Pipeline] = relationship(back_populates="stages")


class Deal(UUIDMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "deals"
    __table_args__ = (Index("ix_deals_stage_status", "stage_id", "status"),)

    reference: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(220))

    pipeline_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("pipelines.id", ondelete="RESTRICT"), index=True
    )
    stage_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("pipeline_stages.id", ondelete="RESTRICT"), index=True
    )
    status: Mapped[str] = mapped_column(String(20), default=DealStatus.OPEN, index=True)

    value: Mapped[float] = mapped_column(Numeric(14, 2), default=0, index=True)
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    probability: Mapped[int] = mapped_column(Integer, default=10)

    expected_close_on: Mapped[date | None] = mapped_column(Date, default=None, index=True)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    lost_reason: Mapped[str | None] = mapped_column(String(300), default=None)

    company_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("companies.id", ondelete="SET NULL"), index=True, default=None
    )
    contact_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("contacts.id", ondelete="SET NULL"), index=True, default=None
    )
    lead_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("leads.id", ondelete="SET NULL"), default=None
    )
    owner_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), index=True, default=None
    )

    # What the deal is about — a service, a turnkey unit, or a plan licence.
    service_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("services.id", ondelete="SET NULL"), default=None
    )
    turnkey_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("turnkey_projects.id", ondelete="SET NULL"), default=None
    )

    last_activity_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, index=True
    )
    meta: Mapped[dict] = mapped_column(JSONType, default=dict)

    stage: Mapped[PipelineStage] = relationship(lazy="joined")
    activities: Mapped[list[Activity]] = relationship(
        back_populates="deal", cascade="all, delete-orphan", lazy="selectin"
    )

    @property
    def weighted_value(self) -> float:
        return float(self.value or 0) * (self.probability or 0) / 100


class Activity(UUIDMixin, TimestampMixin, Base):
    """Anything that happened against a lead, deal or contact."""

    __tablename__ = "activities"
    __table_args__ = (Index("ix_activities_entity", "entity_type", "entity_id"),)

    kind: Mapped[str] = mapped_column(String(30), default=ActivityKind.NOTE, index=True)
    subject: Mapped[str] = mapped_column(String(250))
    body: Mapped[str | None] = mapped_column(Text, default=None)

    entity_type: Mapped[str] = mapped_column(String(40), index=True)   # lead | deal | contact
    entity_id: Mapped[uuid.UUID] = mapped_column(GUID(), index=True)

    deal_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("deals.id", ondelete="CASCADE"), index=True, default=None
    )
    actor_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), index=True, default=None
    )
    actor_label: Mapped[str] = mapped_column(String(160), default="system")

    occurred_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, index=True
    )
    duration_minutes: Mapped[int | None] = mapped_column(Integer, default=None)
    outcome: Mapped[str | None] = mapped_column(String(200), default=None)
    meta: Mapped[dict] = mapped_column(JSONType, default=dict)

    deal: Mapped[Deal | None] = relationship(back_populates="activities")


class Task(UUIDMixin, TimestampMixin, Base):
    """Assigned follow-up. Created by a person or by an automation."""

    __tablename__ = "tasks"
    __table_args__ = (Index("ix_tasks_assignee_due", "assignee_id", "due_at", "completed_at"),)

    title: Mapped[str] = mapped_column(String(250))
    description: Mapped[str | None] = mapped_column(Text, default=None)
    priority: Mapped[str] = mapped_column(String(20), default="normal", index=True)

    entity_type: Mapped[str | None] = mapped_column(String(40), index=True, default=None)
    entity_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), index=True, default=None)

    assignee_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), index=True, default=None
    )
    created_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)

    due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True, default=None)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    completed_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)

    # Set when an automation created this task, for traceability.
    workflow_run_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None, index=True)

    @property
    def is_open(self) -> bool:
        return self.completed_at is None


class JobApplication(UUIDMixin, TimestampMixin, Base):
    """Careers pipeline — the recruiting counterpart of a lead."""

    __tablename__ = "job_applications"

    reference: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    job_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("job_openings.id", ondelete="CASCADE"), index=True
    )

    name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(200), index=True)
    phone: Mapped[str] = mapped_column(String(40))
    experience: Mapped[str] = mapped_column(String(60), default="")
    portfolio_url: Mapped[str | None] = mapped_column(String(500), default=None)
    cover_note: Mapped[str | None] = mapped_column(Text, default=None)

    resume_media_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("media_assets.id", ondelete="SET NULL"), default=None
    )

    stage: Mapped[str] = mapped_column(
        String(30), default=ApplicationStage.RECEIVED, index=True
    )
    rating: Mapped[int | None] = mapped_column(Integer, default=None)
    reviewer_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), default=None
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    rejection_reason: Mapped[str | None] = mapped_column(String(300), default=None)


class NewsletterSubscriber(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "newsletter_subscribers"

    email: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    source: Mapped[str] = mapped_column(String(60), default="website")
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    unsubscribed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    # Stored so an unsubscribe link can be verified without a login.
    unsubscribe_token: Mapped[str] = mapped_column(String(64), index=True)
