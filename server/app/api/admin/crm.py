"""CRM console: leads, deals, pipelines, activities, tasks, applications."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Response, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.automation.events import Event, emit
from app.core.config import settings
from app.core.deps import CurrentUser, DbSession, Pagination, require
from app.core.errors import BusinessRuleError, NotFoundError
from app.models.crm import (
    Activity,
    Company,
    Contact,
    Deal,
    JobApplication,
    Lead,
    LeadDocument,
    NewsletterSubscriber,
    Pipeline,
    PipelineStage,
    Task,
)
from app.models.enums import DealStatus, LeadStatus
from app.schemas.crm import (
    ActivityCreate,
    ActivityOut,
    ApplicationOut,
    ApplicationUpdate,
    CompanyCreate,
    CompanyOut,
    ContactCreate,
    ContactOut,
    DealCreate,
    DealMove,
    DealOut,
    DealUpdate,
    LeadConvert,
    LeadOut,
    LeadUpdate,
    PipelineOut,
    SubscriberOut,
    TaskCreate,
    TaskOut,
    TaskUpdate,
)
from app.services import crm as svc

router = APIRouter(tags=["admin:crm"])


# --------------------------------------------------------------------- leads
@router.get("/leads", response_model=list[LeadOut], dependencies=[require("crm.lead.read")])
async def list_leads(
    session: DbSession,
    page: Pagination,
    status_filter: LeadStatus | None = None,
    owner_id: uuid.UUID | None = None,
    q: str | None = None,
    overdue: bool = False,
    enquiry_type: str | None = None,
) -> list[LeadOut]:
    query = select(Lead).where(Lead.deleted_at.is_(None))

    if enquiry_type:
        query = query.where(Lead.enquiry_type == enquiry_type)
    if status_filter:
        query = query.where(Lead.status == status_filter)
    if owner_id:
        query = query.where(Lead.owner_id == owner_id)
    if overdue:
        # Past its first-response deadline and still unanswered.
        query = query.where(
            Lead.first_responded_at.is_(None),
            Lead.first_response_due_at < datetime.now(UTC),
        )
    if q:
        term = f"%{q.lower()}%"
        query = query.where(
            Lead.name.ilike(term) | Lead.email.ilike(term) | Lead.reference.ilike(term)
        )

    result = await session.execute(
        query.order_by(Lead.score.desc(), Lead.created_at.desc())
        .offset(page.offset)
        .limit(page.page_size)
    )
    return [LeadOut.model_validate(row) for row in result.scalars().all()]


@router.get("/leads/{lead_id}", response_model=LeadOut, dependencies=[require("crm.lead.read")])
async def get_lead(session: DbSession, lead_id: uuid.UUID) -> LeadOut:
    lead = await session.get(Lead, lead_id)
    if lead is None or lead.deleted_at is not None:
        raise NotFoundError("Lead", lead_id)
    return LeadOut.model_validate(lead)


@router.get("/leads/{lead_id}/documents/{document_id}", dependencies=[require("crm.lead.read")])
async def download_lead_document(
    session: DbSession, lead_id: uuid.UUID, document_id: uuid.UUID
) -> FileResponse:
    """The only way to read a visitor's file: signed in, with permission."""
    document = await session.get(LeadDocument, document_id)
    if document is None or document.lead_id != lead_id:
        raise NotFoundError("Document", document_id)
    path = settings.media_root / document.storage_path
    if not path.is_file():
        raise NotFoundError("Document", document_id)
    # Always a download, never rendered in our origin.
    return FileResponse(
        path, media_type="application/octet-stream", filename=document.original_filename
    )


@router.patch("/leads/{lead_id}", response_model=LeadOut, dependencies=[require("crm.lead.write")])
async def update_lead(
    session: DbSession, lead_id: uuid.UUID, payload: LeadUpdate, actor: CurrentUser
) -> LeadOut:
    lead = await session.get(Lead, lead_id)
    if lead is None:
        raise NotFoundError("Lead", lead_id)

    data = payload.model_dump(exclude_unset=True)
    previous_status = lead.status
    previous_owner = lead.owner_id

    for key, value in data.items():
        setattr(lead, key, value)
    await session.flush()

    if "status" in data and data["status"] != previous_status:
        await emit(
            session,
            Event.LEAD_STATUS_CHANGED,
            entity_type="lead",
            entity_id=lead.id,
            payload={"reference": lead.reference, "from": previous_status, "to": lead.status},
            actor_id=actor.id,
        )
        if lead.status == LeadStatus.QUALIFIED:
            await emit(
                session,
                Event.LEAD_QUALIFIED,
                entity_type="lead",
                entity_id=lead.id,
                payload={"reference": lead.reference, "name": lead.name, "email": lead.email},
                actor_id=actor.id,
            )

    if "owner_id" in data and data["owner_id"] != previous_owner:
        await emit(
            session,
            Event.LEAD_ASSIGNED,
            entity_type="lead",
            entity_id=lead.id,
            payload={"reference": lead.reference, "owner_id": str(lead.owner_id)},
            actor_id=actor.id,
        )

    return LeadOut.model_validate(lead)


@router.post(
    "/leads/{lead_id}/respond", response_model=LeadOut, dependencies=[require("crm.lead.write")]
)
async def mark_responded(
    session: DbSession, lead_id: uuid.UUID, actor: CurrentUser
) -> LeadOut:
    """Stop the SLA clock. Recorded once — the *first* response is what is measured."""
    lead = await session.get(Lead, lead_id)
    if lead is None:
        raise NotFoundError("Lead", lead_id)
    return LeadOut.model_validate(await svc.mark_first_response(session, lead, actor.id))


@router.post(
    "/leads/{lead_id}/convert",
    response_model=DealOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("crm.deal.write")],
)
async def convert_lead(
    session: DbSession, lead_id: uuid.UUID, payload: LeadConvert, actor: CurrentUser
) -> DealOut:
    lead = await session.get(Lead, lead_id)
    if lead is None:
        raise NotFoundError("Lead", lead_id)
    if lead.status == LeadStatus.CONVERTED:
        raise BusinessRuleError(f"Lead {lead.reference} has already been converted.")

    pipeline = None
    if payload.pipeline_key:
        found = await session.execute(select(Pipeline).where(Pipeline.key == payload.pipeline_key))
        pipeline = found.unique().scalar_one_or_none()
        if pipeline is None:
            raise NotFoundError("Pipeline", payload.pipeline_key)

    deal = await svc.convert_lead_to_deal(
        session,
        lead,
        title=payload.title,
        value=float(payload.value or 0),
        owner_id=payload.owner_id or lead.owner_id or actor.id,
        pipeline=pipeline,
    )
    if payload.expected_close_on:
        deal.expected_close_on = payload.expected_close_on
        await session.flush()
    return DealOut.model_validate(deal)


# --------------------------------------------------------------------- deals
@router.get("/pipelines", response_model=list[PipelineOut], dependencies=[require("crm.deal.read")])
async def list_pipelines(session: DbSession) -> list[PipelineOut]:
    result = await session.execute(
        select(Pipeline).options(selectinload(Pipeline.stages)).order_by(Pipeline.name)
    )
    return [PipelineOut.model_validate(row) for row in result.scalars().unique().all()]


@router.get("/pipelines/{pipeline_id}/summary", dependencies=[require("crm.deal.read")])
async def pipeline_summary(session: DbSession, pipeline_id: uuid.UUID) -> dict:
    """Per-stage counts, totals and the probability-weighted forecast."""
    stages = await svc.pipeline_summary(session, pipeline_id)

    open_value = sum(stage["total_value"] for stage in stages)
    weighted = sum(stage["weighted_value"] for stage in stages)

    won = await session.execute(
        select(func.count())
        .select_from(Deal)
        .where(
            Deal.pipeline_id == pipeline_id,
            Deal.status == DealStatus.WON,
            Deal.closed_at >= datetime.now(UTC).replace(day=1, hour=0, minute=0, second=0),
        )
    )
    return {
        "stages": stages,
        "totalOpenValue": open_value,
        "weightedValue": weighted,
        "wonThisMonth": int(won.scalar() or 0),
        "openCount": sum(stage["deal_count"] for stage in stages),
    }


@router.get("/deals", response_model=list[DealOut], dependencies=[require("crm.deal.read")])
async def list_deals(
    session: DbSession,
    page: Pagination,
    pipeline_id: uuid.UUID | None = None,
    stage_id: uuid.UUID | None = None,
    owner_id: uuid.UUID | None = None,
    deal_status: DealStatus | None = None,
) -> list[DealOut]:
    query = select(Deal).where(Deal.deleted_at.is_(None))
    if pipeline_id:
        query = query.where(Deal.pipeline_id == pipeline_id)
    if stage_id:
        query = query.where(Deal.stage_id == stage_id)
    if owner_id:
        query = query.where(Deal.owner_id == owner_id)
    if deal_status:
        query = query.where(Deal.status == deal_status)

    result = await session.execute(
        query.order_by(Deal.value.desc()).offset(page.offset).limit(page.page_size)
    )
    return [DealOut.model_validate(row) for row in result.scalars().unique().all()]


@router.post(
    "/deals",
    response_model=DealOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("crm.deal.write")],
)
async def create_deal(session: DbSession, payload: DealCreate, actor: CurrentUser) -> DealOut:
    pipeline = await svc.default_pipeline(session)
    if payload.pipeline_key:
        result = await session.execute(select(Pipeline).where(Pipeline.key == payload.pipeline_key))
        pipeline = result.unique().scalar_one_or_none() or pipeline

    stages = sorted(pipeline.stages, key=lambda s: s.position)
    if not stages:
        raise BusinessRuleError(f"Pipeline '{pipeline.key}' has no stages configured.")

    stage = stages[0]
    if payload.stage_key:
        stage = next((s for s in stages if s.key == payload.stage_key), stage)

    deal = Deal(
        reference=await svc.generate_reference(session, Deal, "DEAL"),
        title=payload.title,
        pipeline_id=pipeline.id,
        stage_id=stage.id,
        value=payload.value,
        probability=stage.probability,
        expected_close_on=payload.expected_close_on,
        company_id=payload.company_id,
        contact_id=payload.contact_id,
        owner_id=payload.owner_id or actor.id,
    )
    session.add(deal)
    await session.flush()

    await emit(
        session,
        Event.DEAL_CREATED,
        entity_type="deal",
        entity_id=deal.id,
        payload={"reference": deal.reference, "title": deal.title, "value": float(deal.value)},
        actor_id=actor.id,
    )
    return DealOut.model_validate(deal)


@router.patch("/deals/{deal_id}", response_model=DealOut, dependencies=[require("crm.deal.write")])
async def update_deal(
    session: DbSession, deal_id: uuid.UUID, payload: DealUpdate
) -> DealOut:
    deal = await session.get(Deal, deal_id)
    if deal is None:
        raise NotFoundError("Deal", deal_id)

    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(deal, key, value)
    await session.flush()
    return DealOut.model_validate(deal)


@router.post(
    "/deals/{deal_id}/move", response_model=DealOut, dependencies=[require("crm.deal.write")]
)
async def move_deal(
    session: DbSession, deal_id: uuid.UUID, payload: DealMove, actor: CurrentUser
) -> DealOut:
    """Stage transitions go through the service so won/lost side effects fire."""
    deal = await session.get(Deal, deal_id)
    if deal is None:
        raise NotFoundError("Deal", deal_id)

    result = await session.execute(
        select(PipelineStage).where(
            PipelineStage.pipeline_id == deal.pipeline_id, PipelineStage.key == payload.stage_key
        )
    )
    stage = result.scalar_one_or_none()
    if stage is None:
        raise NotFoundError("Pipeline stage", payload.stage_key)

    if stage.is_lost and not payload.lost_reason:
        raise BusinessRuleError("A lost deal needs a reason — it is the only useful part.")

    moved = await svc.move_deal(
        session, deal, stage, lost_reason=payload.lost_reason, actor_id=actor.id
    )
    return DealOut.model_validate(moved)


# ---------------------------------------------------------------- activities
@router.get(
    "/activities", response_model=list[ActivityOut], dependencies=[require("crm.lead.read")]
)
async def list_activities(
    session: DbSession,
    page: Pagination,
    entity_type: str | None = None,
    entity_id: uuid.UUID | None = None,
) -> list[ActivityOut]:
    query = select(Activity)
    if entity_type:
        query = query.where(Activity.entity_type == entity_type)
    if entity_id:
        query = query.where(Activity.entity_id == entity_id)

    result = await session.execute(
        query.order_by(Activity.occurred_at.desc()).offset(page.offset).limit(page.page_size)
    )
    return [ActivityOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/activities",
    response_model=ActivityOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("crm.lead.write")],
)
async def log_activity(
    session: DbSession, payload: ActivityCreate, actor: CurrentUser
) -> ActivityOut:
    activity = await svc.log_activity(
        session,
        kind=payload.kind,
        subject=payload.subject,
        body=payload.body,
        entity_type=payload.entity_type,
        entity_id=payload.entity_id,
        actor_id=actor.id,
        actor_label=actor.email,
        duration_minutes=payload.duration_minutes,
        outcome=payload.outcome,
    )
    if payload.occurred_at:
        activity.occurred_at = payload.occurred_at
        await session.flush()
    return ActivityOut.model_validate(activity)


# --------------------------------------------------------------------- tasks
@router.get("/tasks", response_model=list[TaskOut], dependencies=[require("crm.task.read")])
async def list_tasks(
    session: DbSession,
    page: Pagination,
    assignee_id: uuid.UUID | None = None,
    open_only: bool = True,
) -> list[TaskOut]:
    query = select(Task)
    if assignee_id:
        query = query.where(Task.assignee_id == assignee_id)
    if open_only:
        query = query.where(Task.completed_at.is_(None))

    result = await session.execute(
        query.order_by(Task.due_at.asc().nullslast()).offset(page.offset).limit(page.page_size)
    )
    return [TaskOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/tasks",
    response_model=TaskOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("crm.task.write")],
)
async def create_task(session: DbSession, payload: TaskCreate, actor: CurrentUser) -> TaskOut:
    task = Task(**payload.model_dump(), created_by_id=actor.id)
    session.add(task)
    await session.flush()

    await emit(
        session,
        Event.TASK_CREATED,
        entity_type="task",
        entity_id=task.id,
        payload={"title": task.title, "assignee_id": str(task.assignee_id or "")},
        actor_id=actor.id,
    )
    return TaskOut.model_validate(task)


@router.patch("/tasks/{task_id}", response_model=TaskOut, dependencies=[require("crm.task.write")])
async def update_task(
    session: DbSession, task_id: uuid.UUID, payload: TaskUpdate, actor: CurrentUser
) -> TaskOut:
    task = await session.get(Task, task_id)
    if task is None:
        raise NotFoundError("Task", task_id)

    data = payload.model_dump(exclude_unset=True)
    completed = data.pop("completed", None)

    for key, value in data.items():
        setattr(task, key, value)

    if completed is True and task.completed_at is None:
        task.completed_at = datetime.now(UTC)
        task.completed_by_id = actor.id
        await emit(
            session,
            Event.TASK_COMPLETED,
            entity_type="task",
            entity_id=task.id,
            payload={"title": task.title},
            actor_id=actor.id,
        )
    elif completed is False:
        task.completed_at = None
        task.completed_by_id = None

    await session.flush()
    return TaskOut.model_validate(task)


# ----------------------------------------------------------- companies/contacts
@router.get(
    "/companies", response_model=list[CompanyOut], dependencies=[require("crm.contact.read")]
)
async def list_companies(session: DbSession, page: Pagination, q: str | None = None):
    query = select(Company).where(Company.deleted_at.is_(None))
    if q:
        query = query.where(Company.name.ilike(f"%{q}%"))
    result = await session.execute(
        query.order_by(Company.name).offset(page.offset).limit(page.page_size)
    )
    return [CompanyOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/companies",
    response_model=CompanyOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("crm.contact.write")],
)
async def create_company(session: DbSession, payload: CompanyCreate) -> CompanyOut:
    company = Company(**payload.model_dump())
    session.add(company)
    await session.flush()
    return CompanyOut.model_validate(company)


@router.get(
    "/contacts", response_model=list[ContactOut], dependencies=[require("crm.contact.read")]
)
async def list_contacts(
    session: DbSession, page: Pagination, company_id: uuid.UUID | None = None, q: str | None = None
):
    query = select(Contact).where(Contact.deleted_at.is_(None))
    if company_id:
        query = query.where(Contact.company_id == company_id)
    if q:
        term = f"%{q}%"
        query = query.where(
            Contact.first_name.ilike(term) | Contact.last_name.ilike(term) | Contact.email.ilike(term)
        )
    result = await session.execute(
        query.order_by(Contact.first_name).offset(page.offset).limit(page.page_size)
    )
    return [ContactOut.model_validate(row) for row in result.scalars().unique().all()]


@router.post(
    "/contacts",
    response_model=ContactOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("crm.contact.write")],
)
async def create_contact(session: DbSession, payload: ContactCreate) -> ContactOut:
    contact = Contact(**payload.model_dump())
    session.add(contact)
    await session.flush()
    return ContactOut.model_validate(contact)


# -------------------------------------------------------------- applications
@router.get(
    "/applications",
    response_model=list[ApplicationOut],
    dependencies=[require("crm.application.read")],
)
async def list_applications(
    session: DbSession,
    page: Pagination,
    job_id: uuid.UUID | None = None,
    stage: str | None = None,
) -> list[ApplicationOut]:
    query = select(JobApplication)
    if job_id:
        query = query.where(JobApplication.job_id == job_id)
    if stage:
        query = query.where(JobApplication.stage == stage)

    result = await session.execute(
        query.order_by(JobApplication.created_at.desc()).offset(page.offset).limit(page.page_size)
    )
    return [ApplicationOut.model_validate(row) for row in result.scalars().all()]


@router.patch(
    "/applications/{application_id}",
    response_model=ApplicationOut,
    dependencies=[require("crm.application.write")],
)
async def update_application(
    session: DbSession,
    application_id: uuid.UUID,
    payload: ApplicationUpdate,
    actor: CurrentUser,
) -> ApplicationOut:
    application = await session.get(JobApplication, application_id)
    if application is None:
        raise NotFoundError("Application", application_id)

    previous = application.stage
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(application, key, value)

    if "stage" in data and data["stage"] != previous:
        application.reviewer_id = application.reviewer_id or actor.id
        application.reviewed_at = datetime.now(UTC)
        await emit(
            session,
            Event.APPLICATION_STAGE_CHANGED,
            entity_type="job_application",
            entity_id=application.id,
            payload={
                "reference": application.reference,
                "name": application.name,
                "email": application.email,
                "from": previous,
                "to": application.stage,
            },
            actor_id=actor.id,
        )

    await session.flush()
    return ApplicationOut.model_validate(application)


# --------------------------------------------------------------- subscribers
@router.get(
    "/subscribers", response_model=list[SubscriberOut], dependencies=[require("crm.contact.read")]
)
async def list_subscribers(
    session: DbSession, page: Pagination, active_only: bool = True
) -> list[SubscriberOut]:
    query = select(NewsletterSubscriber)
    if active_only:
        query = query.where(NewsletterSubscriber.is_active.is_(True))
    result = await session.execute(
        query.order_by(NewsletterSubscriber.created_at.desc())
        .offset(page.offset)
        .limit(page.page_size)
    )
    return [SubscriberOut.model_validate(row) for row in result.scalars().all()]


@router.delete(
    "/subscribers/{subscriber_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[require("crm.contact.write")],
)
async def remove_subscriber(session: DbSession, subscriber_id: uuid.UUID) -> Response:
    subscriber = await session.get(NewsletterSubscriber, subscriber_id)
    if subscriber is None:
        raise NotFoundError("Subscriber", subscriber_id)
    subscriber.is_active = False
    subscriber.unsubscribed_at = datetime.now(UTC)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
