"""Public form submissions — the entry point into the CRM.

Every submission here creates a durable record *and* emits a domain event, so
automation (acknowledgement email, owner assignment, SLA clock) is configuration
rather than code in a route handler.
"""

from __future__ import annotations

import secrets
from datetime import UTC, datetime

from fastapi import APIRouter, File, Form, Request, UploadFile, status
from sqlalchemy import select

from app.automation.events import Event, emit
from app.core.deps import DbSession
from app.core.errors import BusinessRuleError, NotFoundError
from app.models.catalog import JobOpening
from app.models.crm import JobApplication, NewsletterSubscriber
from app.models.enums import ApplicationStage
from app.schemas.common import SubmissionResult
from app.schemas.public import ApplicationPayload, EnquiryPayload, NewsletterPayload
from app.services import crm as crm_svc
from app.services import enquiries as enquiry_svc
from app.services.catalog import published

router = APIRouter(tags=["forms"])


def _client(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.post("/enquiries", response_model=SubmissionResult, status_code=status.HTTP_201_CREATED)
async def submit_enquiry(
    session: DbSession, request: Request, payload: EnquiryPayload
) -> SubmissionResult:
    # A repeat of a submission we already hold is the same enquiry: the visitor
    # pressed the button twice, or their connection dropped before our answer.
    existing = await enquiry_svc.find_submission(session, payload.submission_id)
    if existing is not None:
        return SubmissionResult(reference=existing.reference, received_at=existing.created_at)

    enquiry_svc.limiter.check(_client(request))
    if payload.website:
        # Says so, rather than pretending: an over-eager autofill is a person.
        raise BusinessRuleError("This enquiry could not be accepted. Please email us instead.")

    details = {
        "designation": payload.designation,
        "service": payload.service,
        "project_location": payload.project_location,
        "project_scope": payload.project_scope,
        "configuration": payload.configuration,
        "contact_time": payload.contact_time,
        "site_visit": payload.site_visit or None,
    }
    origin = payload.origin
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
        meta={key: value for key, value in details.items() if value},
        utm={k: v for k, v in origin.items() if k.startswith("utm_")},
        source_detail=(origin.get("page") or origin.get("landing") or None),
        submission_id=payload.submission_id,
    )
    return SubmissionResult(reference=lead.reference, received_at=lead.created_at)


@router.post("/enquiries/documents", status_code=status.HTTP_201_CREATED)
async def attach_document(
    session: DbSession,
    submission_id: str = Form(..., alias="submissionId", max_length=40),
    file: UploadFile = File(...),
) -> dict:
    """Attach one file to an enquiry just sent.

    Holding the submission id, which only the sender's browser knows, is what
    authorises this. It stops working half an hour after the enquiry.
    """
    raw = await file.read(enquiry_svc.MAX_DOCUMENT_BYTES + 1)
    document = await enquiry_svc.attach_document(
        session, submission_id=submission_id, filename=file.filename, raw=raw
    )
    return {"ok": True, "name": document.original_filename}


@router.post("/careers/apply", response_model=SubmissionResult, status_code=status.HTTP_201_CREATED)
async def apply(session: DbSession, payload: ApplicationPayload) -> SubmissionResult:
    """`role` is the job slug the client posts back from the listing."""
    result = await session.execute(
        published(select(JobOpening), JobOpening).where(JobOpening.slug == payload.role)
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
