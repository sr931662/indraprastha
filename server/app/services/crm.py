"""CRM business logic: enquiry intake, scoring, qualification, deal movement."""

from __future__ import annotations

import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.automation.events import Event, emit
from app.core.errors import BusinessRuleError, NotFoundError
from app.models.crm import (
    Activity,
    Contact,
    Deal,
    Lead,
    NewsletterSubscriber,
    Pipeline,
    PipelineStage,
)
from app.models.enums import ActivityKind, DealStatus, LeadStatus

# First-response targets by enquiry type, in hours. Commercial enquiries get a
# tighter clock because that is where response time actually converts.
SLA_HOURS: dict[str, int] = {
    "Real Estate": 4,
    "Corporate & Institutional": 8,
    "Architecture & Engineering": 8,
    "Turn-Key Project": 4,
    "Property Enquiry": 4,
    "Floor Plan Licence": 8,
    "New Project": 8,
    "Architecture": 12,
    "Civil Engineering": 12,
    "Partnership": 24,
    "Careers": 48,
    "General Enquiry": 24,
}
DEFAULT_SLA_HOURS = 24


async def generate_reference(session: AsyncSession, model: Any, prefix: str) -> str:
    """Human-readable sequential reference, e.g. LEAD-2026-0043."""
    year = datetime.now(UTC).year
    result = await session.execute(
        select(func.count()).select_from(model).where(model.reference.like(f"{prefix}-{year}-%"))
    )
    sequence = (result.scalar() or 0) + 1

    # Collisions are possible under concurrency; walk forward until free.
    for offset in range(50):
        candidate = f"{prefix}-{year}-{sequence + offset:04d}"
        exists = await session.execute(select(model.id).where(model.reference == candidate))
        if exists.scalar_one_or_none() is None:
            return candidate

    return f"{prefix}-{year}-{secrets.token_hex(3).upper()}"


def score_lead(lead: Lead) -> int:
    """Heuristic 0-100 lead score.

    Deliberately simple and legible: a sales lead should be able to look at a
    score and understand where it came from. Weights live here, not in a model.
    """
    score = 0

    budget_points = {
        "₹10 Cr+": 35,
        "₹2 – 10 Cr": 28,
        "₹50 L – 2 Cr": 18,
        "Under ₹50 L": 8,
        "Not decided": 4,
    }
    score += budget_points.get(lead.budget_band or "", 0)

    intent_points = {
        "Real Estate": 22,
        "Corporate & Institutional": 24,
        "Architecture & Engineering": 18,
        "Turn-Key Project": 25,
        "Property Enquiry": 22,
        "New Project": 20,
        "Floor Plan Licence": 14,
        "Architecture": 16,
        "Civil Engineering": 16,
        "Partnership": 10,
        "General Enquiry": 5,
        "Careers": 0,
    }
    score += intent_points.get(lead.enquiry_type or "", 5)

    # A specific project or plan in the enquiry is a strong intent signal.
    if lead.interest_ref:
        score += 12
    if lead.company_name:
        score += 6
    if lead.phone:
        score += 5

    # A considered message beats a one-liner.
    message_length = len(lead.message or "")
    if message_length > 400:
        score += 12
    elif message_length > 150:
        score += 7
    elif message_length > 40:
        score += 3

    return max(0, min(100, score))


def sla_deadline(enquiry_type: str | None, from_time: datetime | None = None) -> datetime:
    hours = SLA_HOURS.get(enquiry_type or "", DEFAULT_SLA_HOURS)
    return (from_time or datetime.now(UTC)) + timedelta(hours=hours)


async def create_lead_from_enquiry(
    session: AsyncSession,
    *,
    name: str,
    email: str,
    phone: str,
    enquiry_type: str,
    message: str,
    company_name: str | None = None,
    project_type: str | None = None,
    budget_band: str | None = None,
    interest_ref: str | None = None,
    source: str = "website",
    utm: dict[str, Any] | None = None,
    meta: dict[str, Any] | None = None,
    submission_id: str | None = None,
    source_detail: str | None = None,
    request_id: str | None = None,
) -> Lead:
    """Turn a public enquiry into a scored, SLA-tracked lead."""
    lead = Lead(
        reference=await generate_reference(session, Lead, "LEAD"),
        name=name.strip(),
        email=email.strip().lower(),
        phone=phone.strip(),
        company_name=company_name,
        enquiry_type=enquiry_type,
        project_type=project_type,
        budget_band=budget_band,
        message=message,
        interest_ref=interest_ref,
        source=source,
        status=LeadStatus.NEW,
        utm=utm or {},
        meta=meta or {},
        submission_id=submission_id,
        source_detail=source_detail,
    )
    lead.score = score_lead(lead)
    lead.first_response_due_at = sla_deadline(enquiry_type)

    session.add(lead)
    await session.flush()

    # Link to an existing contact when we already know this person.
    existing = await session.execute(
        select(Contact).where(Contact.email == lead.email).limit(1)
    )
    contact = existing.scalar_one_or_none()
    if contact is None:
        first, _, last = name.strip().partition(" ")
        contact = Contact(
            first_name=first or name,
            last_name=last or None,
            email=lead.email,
            phone=lead.phone,
        )
        session.add(contact)
        await session.flush()
    lead.contact_id = contact.id

    session.add(
        Activity(
            kind=ActivityKind.SYSTEM,
            subject=f"Enquiry received via {source}",
            body=message[:2000],
            entity_type="lead",
            entity_id=lead.id,
            actor_label="website",
            occurred_at=datetime.now(UTC),
        )
    )

    await emit(
        session,
        Event.LEAD_CREATED,
        entity_type="lead",
        entity_id=lead.id,
        payload={
            "reference": lead.reference,
            "name": lead.name,
            "email": lead.email,
            "phone": lead.phone,
            "enquiry_type": lead.enquiry_type,
            "project_type": lead.project_type,
            "budget_band": lead.budget_band,
            "score": lead.score,
            "source": lead.source,
            "interest_ref": lead.interest_ref,
            "message": lead.message,
        },
        request_id=request_id,
    )
    return lead


async def mark_first_response(session: AsyncSession, lead: Lead, actor_id: uuid.UUID | None) -> Lead:
    """Stop the SLA clock. Idempotent — the first response is the one that counts."""
    if lead.first_responded_at is None:
        lead.first_responded_at = datetime.now(UTC)
        if lead.status == LeadStatus.NEW:
            lead.status = LeadStatus.CONTACTED
        session.add(
            Activity(
                kind=ActivityKind.SYSTEM,
                subject="First response logged",
                entity_type="lead",
                entity_id=lead.id,
                actor_id=actor_id,
                occurred_at=datetime.now(UTC),
            )
        )
        await session.flush()
    return lead


async def default_pipeline(session: AsyncSession) -> Pipeline:
    result = await session.execute(
        select(Pipeline).order_by(Pipeline.is_default.desc(), Pipeline.created_at).limit(1)
    )
    pipeline = result.scalars().first()
    if pipeline is None:
        raise NotFoundError("Pipeline")
    return pipeline


async def convert_lead_to_deal(
    session: AsyncSession,
    lead: Lead,
    *,
    title: str | None = None,
    value: float = 0,
    owner_id: uuid.UUID | None = None,
    pipeline: Pipeline | None = None,
    request_id: str | None = None,
) -> Deal:
    """Qualify a lead into a deal on the first stage of a pipeline."""
    if lead.status == LeadStatus.CONVERTED:
        raise BusinessRuleError("This lead has already been converted.")

    pipeline = pipeline or await default_pipeline(session)
    if not pipeline.stages:
        raise BusinessRuleError("The pipeline has no stages configured.")
    first_stage = pipeline.stages[0]

    deal = Deal(
        reference=await generate_reference(session, Deal, "DEAL"),
        title=title or f"{lead.enquiry_type} — {lead.name}",
        pipeline_id=pipeline.id,
        stage_id=first_stage.id,
        status=DealStatus.OPEN,
        value=value,
        probability=first_stage.probability,
        contact_id=lead.contact_id,
        lead_id=lead.id,
        owner_id=owner_id or lead.owner_id,
        last_activity_at=datetime.now(UTC),
    )
    session.add(deal)

    lead.status = LeadStatus.CONVERTED
    lead.converted_at = datetime.now(UTC)
    await session.flush()

    await emit(
        session,
        Event.DEAL_CREATED,
        entity_type="deal",
        entity_id=deal.id,
        payload={
            "reference": deal.reference,
            "title": deal.title,
            "value": float(deal.value or 0),
            "stage": first_stage.key,
            "lead_reference": lead.reference,
            "owner_id": str(deal.owner_id) if deal.owner_id else None,
        },
        request_id=request_id,
    )
    await emit(
        session,
        Event.LEAD_QUALIFIED,
        entity_type="lead",
        entity_id=lead.id,
        payload={"reference": lead.reference, "deal_id": str(deal.id)},
        request_id=request_id,
    )
    return deal


async def move_deal(
    session: AsyncSession,
    deal: Deal,
    stage: PipelineStage,
    *,
    actor_id: uuid.UUID | None = None,
    lost_reason: str | None = None,
) -> Deal:
    """Move a deal and keep status, probability and close date consistent."""
    if stage.pipeline_id != deal.pipeline_id:
        raise BusinessRuleError("That stage belongs to a different pipeline.")

    previous = deal.stage.key if deal.stage else None
    deal.stage_id = stage.id
    deal.probability = stage.probability
    deal.last_activity_at = datetime.now(UTC)

    if stage.is_won:
        deal.status = DealStatus.WON
        deal.probability = 100
        deal.closed_at = datetime.now(UTC)
    elif stage.is_lost:
        deal.status = DealStatus.LOST
        deal.probability = 0
        deal.closed_at = datetime.now(UTC)
        deal.lost_reason = lost_reason
    else:
        deal.status = DealStatus.OPEN
        deal.closed_at = None

    session.add(
        Activity(
            kind=ActivityKind.SYSTEM,
            subject=f"Stage changed: {previous or '—'} → {stage.key}",
            entity_type="deal",
            entity_id=deal.id,
            deal_id=deal.id,
            actor_id=actor_id,
            occurred_at=datetime.now(UTC),
        )
    )
    await session.flush()

    payload = {
        "reference": deal.reference,
        "title": deal.title,
        "from_stage": previous,
        "to_stage": stage.key,
        "value": float(deal.value or 0),
        "owner_id": str(deal.owner_id) if deal.owner_id else None,
    }
    await emit(
        session, Event.DEAL_STAGE_CHANGED, entity_type="deal", entity_id=deal.id, payload=payload
    )
    if stage.is_won:
        await emit(session, Event.DEAL_WON, entity_type="deal", entity_id=deal.id, payload=payload)
    elif stage.is_lost:
        await emit(
            session,
            Event.DEAL_LOST,
            entity_type="deal",
            entity_id=deal.id,
            payload={**payload, "lost_reason": lost_reason},
        )
    return deal


async def log_activity(
    session: AsyncSession,
    *,
    entity_type: str,
    entity_id: uuid.UUID,
    kind: str,
    subject: str,
    body: str | None = None,
    actor_id: uuid.UUID | None = None,
    actor_label: str = "system",
    outcome: str | None = None,
    duration_minutes: int | None = None,
) -> Activity:
    activity = Activity(
        kind=kind,
        subject=subject,
        body=body,
        entity_type=entity_type,
        entity_id=entity_id,
        deal_id=entity_id if entity_type == "deal" else None,
        actor_id=actor_id,
        actor_label=actor_label,
        outcome=outcome,
        duration_minutes=duration_minutes,
        occurred_at=datetime.now(UTC),
    )
    session.add(activity)

    # Any human touch resets the staleness clock.
    if entity_type == "deal":
        deal = await session.get(Deal, entity_id)
        if deal is not None:
            deal.last_activity_at = datetime.now(UTC)
            deal.meta = {k: v for k, v in (deal.meta or {}).items() if k != "stale_flagged_stage"}
    elif entity_type == "lead" and kind in {ActivityKind.CALL, ActivityKind.EMAIL, ActivityKind.MEETING}:
        lead = await session.get(Lead, entity_id)
        if lead is not None:
            await mark_first_response(session, lead, actor_id)

    await session.flush()
    await emit(
        session,
        Event.ACTIVITY_LOGGED,
        entity_type=entity_type,
        entity_id=entity_id,
        payload={"kind": kind, "subject": subject},
    )
    return activity


async def subscribe_newsletter(
    session: AsyncSession, email: str, source: str = "website"
) -> NewsletterSubscriber:
    """Idempotent: re-subscribing reactivates rather than erroring."""
    normalised = email.strip().lower()
    result = await session.execute(
        select(NewsletterSubscriber).where(NewsletterSubscriber.email == normalised)
    )
    subscriber = result.scalar_one_or_none()

    if subscriber is not None:
        if not subscriber.is_active:
            subscriber.is_active = True
            subscriber.unsubscribed_at = None
        await session.flush()
        return subscriber

    subscriber = NewsletterSubscriber(
        email=normalised, source=source, unsubscribe_token=secrets.token_urlsafe(32)
    )
    session.add(subscriber)
    await session.flush()
    await emit(
        session,
        Event.SUBSCRIBER_ADDED,
        entity_type="subscriber",
        entity_id=subscriber.id,
        payload={"email": normalised, "source": source},
    )
    return subscriber


async def pipeline_summary(session: AsyncSession, pipeline_id: uuid.UUID) -> list[dict[str, Any]]:
    """Per-stage deal count, total value and weighted forecast."""
    result = await session.execute(
        select(PipelineStage).where(PipelineStage.pipeline_id == pipeline_id).order_by(
            PipelineStage.position
        )
    )
    stages = result.scalars().all()
    summary: list[dict[str, Any]] = []

    for stage in stages:
        rows = await session.execute(
            select(func.count(Deal.id), func.coalesce(func.sum(Deal.value), 0)).where(
                Deal.stage_id == stage.id, Deal.deleted_at.is_(None)
            )
        )
        count, total = rows.one()
        summary.append(
            {
                "stage": stage.key,
                "name": stage.name,
                "position": stage.position,
                "probability": stage.probability,
                "deal_count": int(count or 0),
                "total_value": float(total or 0),
                "weighted_value": float(total or 0) * stage.probability / 100,
            }
        )

    return summary
