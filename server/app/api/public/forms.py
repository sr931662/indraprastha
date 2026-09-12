"""Public form submissions — the entry point into the CRM.

Every submission here creates a durable record *and* emits a domain event, so
automation (acknowledgement email, owner assignment, SLA clock) is configuration
rather than code in a route handler.
"""

from __future__ import annotations

import secrets
from datetime import UTC, datetime

from fastapi import APIRouter, status
from sqlalchemy import select

from app.automation.events import Event, emit
from app.core.deps import DbSession
from app.core.errors import NotFoundError
from app.models.catalog import JobOpening
from app.models.crm import JobApplication, NewsletterSubscriber
from app.models.enums import ApplicationStage, PublishState
from app.schemas.common import SubmissionResult
from app.schemas.public import ApplicationPayload, EnquiryPayload, NewsletterPayload
from app.services import crm as crm_svc

router = APIRouter(tags=["forms"])


@router.post("/enquiries", response_model=SubmissionResult, status_code=status.HTTP_201_CREATED)
async def submit_enquiry(session: DbSession, payload: EnquiryPayload) -> SubmissionResult:
    lead = await crm_svc.create_lead_from_enquiry(
        session,
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        company_name=payload.company,
        enquiry_type=payload.enquiry_type,
        project_type=payload.project_type,
        budget_band=payload.budget,
        message=payload.message,
        interest_ref=payload.project,
    )
    return SubmissionResult(reference=lead.reference, received_at=lead.created_at)


@router.post("/careers/apply", response_model=SubmissionResult, status_code=status.HTTP_201_CREATED)
async def apply(session: DbSession, payload: ApplicationPayload) -> SubmissionResult:
    """`role` is the job slug the client posts back from the listing."""
    result = await session.execute(
        select(JobOpening).where(
            JobOpening.slug == payload.role,
            JobOpening.state == PublishState.PUBLISHED,
            JobOpening.deleted_at.is_(None),
        )
    )
    job = result.scalar_one_or_none()
    if job is None:
        raise NotFoundError("Job opening", payload.role)

    reference = f"APP-{datetime.now(UTC):%Y%m}-{secrets.token_hex(3).upper()}"
    application = JobApplication(
        reference=reference,
        job_id=job.id,
        name=payload.name,
        email=payload.email.lower(),
        phone=payload.phone,
        experience=payload.experience,
        portfolio_url=payload.portfolio,
        cover_note=payload.cover,
        stage=ApplicationStage.RECEIVED,
    )
    session.add(application)
    await session.flush()

    await emit(
        session,
        Event.APPLICATION_RECEIVED,
        entity_type="job_application",
        entity_id=application.id,
        payload={
            "reference": reference,
            "name": application.name,
            "email": application.email,
            "role": job.title,
            "job_slug": job.slug,
            "resume_name": payload.resume_name,
        },
    )
    return SubmissionResult(reference=reference, received_at=application.created_at)


@router.post("/newsletter", response_model=SubmissionResult, status_code=status.HTTP_201_CREATED)
async def subscribe(session: DbSession, payload: NewsletterPayload) -> SubmissionResult:
    """Idempotent by email.

    Re-subscribing reactivates the existing row rather than creating a duplicate
    or erroring — from the visitor's side both look like success, and a second
    submission is far more often a re-subscribe than a mistake.
    """
    subscriber = await crm_svc.subscribe_newsletter(
        session, payload.email, source=payload.source or "website"
    )
    return SubmissionResult(reference=subscriber.email, received_at=subscriber.created_at)


@router.get("/newsletter/unsubscribe/{token}")
async def unsubscribe(session: DbSession, token: str) -> dict:
    """One-click unsubscribe.

    The token is per-subscriber and unguessable, so the link works without a
    login — which is what makes people actually use it instead of marking spam.
    """
    result = await session.execute(
        select(NewsletterSubscriber).where(NewsletterSubscriber.unsubscribe_token == token)
    )
    subscriber = result.scalar_one_or_none()
    if subscriber is None:
        raise NotFoundError("Subscription")

    subscriber.is_active = False
    subscriber.unsubscribed_at = datetime.now(UTC)
    await session.flush()
    return {"ok": True, "detail": "You have been unsubscribed."}
