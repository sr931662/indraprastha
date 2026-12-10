"""Public catalogue endpoints: projects, turn-key, journal, services, careers."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.deps import DbSession
from app.core.errors import NotFoundError
from app.models.catalog import (
    BlogPost,
    Credential,
    JobOpening,
    Milestone,
    Office,
    Project,
    Service,
    TeamMember,
    Testimonial,
    TurnkeyProject,
)
from app.schemas.public import (
    BlogCard,
    BlogPublic,
    CompanyPublic,
    CredentialPublic,
    JobCard,
    JobPublic,
    MilestonePublic,
    OfficePublic,
    ProjectCard,
    ProjectPublic,
    SearchResult,
    ServicePublic,
    TeamMemberPublic,
    TestimonialPublic,
    TurnkeyCard,
    TurnkeyPublic,
)
from app.services import catalog as svc

router = APIRouter(tags=["public"])

Multi = Annotated[list[str], Query()]


async def _by_slug(session, model, slug: str, label: str, *, options=()):
    query = svc.published(select(model), model).where(model.slug == slug)
    for option in options:
        query = query.options(option)

    result = await session.execute(query)
    entity = result.unique().scalar_one_or_none()
    if entity is None:
        raise NotFoundError(label, slug)
    return entity


# ---------------------------------------------------------------- projects
@router.get("/projects", response_model=list[ProjectCard])
async def list_projects(
    session: DbSession,
    q: str | None = None,
    type: str | None = None,
    city: str | None = None,
    year: str | None = None,
    service: str | None = None,
    status: str | None = None,
    sector: str | None = None,
    sort: str = "newest",
) -> list[ProjectCard]:
    rows = await svc.list_projects(
        session,
        q=q,
        type=type,
        city=city,
        year=year,
        service=service,
        status=status,
        sector=sector,
        sort=sort,
    )
    return [ProjectCard.from_model(row) for row in rows]


@router.get("/projects/{slug}", response_model=ProjectPublic)
async def get_project(session: DbSession, slug: str) -> ProjectPublic:
    project = await _by_slug(
        session, Project, slug, "Project", options=(selectinload(Project.services),)
    )
    return ProjectPublic.from_model(project)


# ----------------------------------------------------------------- turn-key
@router.get("/turnkey", response_model=list[TurnkeyCard])
async def list_turnkey(
    session: DbSession,
    q: str | None = None,
    status: Multi = [],
    propertyType: Multi = [],
    city: Multi = [],
    configuration: Multi = [],
    amenities: Multi = [],
    possession: Multi = [],
    stage: Multi = [],
    maxPrice: float | None = None,
    minArea: int | None = None,
    sort: str = "status",
) -> list[TurnkeyCard]:
    rows = await svc.list_turnkey(
        session,
        q=q,
        status=status,
        propertyType=propertyType,
        city=city,
        configuration=configuration,
        amenities=amenities,
        possession=possession,
        stage=stage,
        maxPrice=maxPrice,
        minArea=minArea,
        sort=sort,
    )
    return [TurnkeyCard.from_model(row) for row in rows]


@router.get("/turnkey/{slug}", response_model=TurnkeyPublic)
async def get_turnkey(session: DbSession, slug: str) -> TurnkeyPublic:
    project = await _by_slug(session, TurnkeyProject, slug, "Turn-key project")
    return TurnkeyPublic.from_model(project)


# ------------------------------------------------------------------ journal
@router.get("/journal", response_model=list[BlogCard])
async def list_posts(
    session: DbSession,
    q: str | None = None,
    category: str | None = None,
    sort: str = "newest",
) -> list[BlogCard]:
    rows = await svc.list_posts(session, q=q, category=category, sort=sort)
    return [BlogCard.from_model(row) for row in rows]


@router.get("/journal/{slug}", response_model=BlogPublic)
async def get_post(session: DbSession, slug: str) -> BlogPublic:
    post = await _by_slug(session, BlogPost, slug, "Article")
    # A read is not worth failing the request over, so it is not awaited on a
    # separate transaction — it rides along with the session commit.
    post.view_count = (post.view_count or 0) + 1
    return BlogPublic.from_model(post)


# ----------------------------------------------------------------- services
@router.get("/services", response_model=list[ServicePublic])
async def list_services(session: DbSession) -> list[ServicePublic]:
    return [ServicePublic.from_model(row) for row in await svc.list_services(session)]


@router.get("/services/{slug}", response_model=ServicePublic)
async def get_service(session: DbSession, slug: str) -> ServicePublic:
    service = await _by_slug(
        session, Service, slug, "Service", options=(selectinload(Service.featured_projects),)
    )
    return ServicePublic.from_model(service)


# ------------------------------------------------------------------ careers
@router.get("/careers", response_model=list[JobCard])
async def list_jobs(
    session: DbSession,
    q: str | None = None,
    department: str | None = None,
    location: str | None = None,
    type: str | None = None,
) -> list[JobCard]:
    rows = await svc.list_jobs(session, q=q, department=department, location=location, type=type)
    return [JobCard.from_model(row) for row in rows]


@router.get("/careers/{slug}", response_model=JobPublic)
async def get_job(session: DbSession, slug: str) -> JobPublic:
    job = await _by_slug(session, JobOpening, slug, "Job opening")
    return JobPublic.from_model(job)


# ------------------------------------------------------------------ company
@router.get("/team", response_model=list[TeamMemberPublic])
async def list_team(session: DbSession) -> list[TeamMemberPublic]:
    result = await session.execute(
        svc.published(select(TeamMember), TeamMember).order_by(
            TeamMember.position, TeamMember.name
        )
    )
    return [TeamMemberPublic.from_model(row) for row in result.scalars().all()]


@router.get("/company", response_model=CompanyPublic)
async def company(session: DbSession) -> CompanyPublic:
    """Team, credentials, testimonials and timeline in one request.

    Every list may be empty, and the site is written to say nothing rather than
    fill a gap. Testimonials additionally need permission on record.
    """

    async def rows(model, *order):
        result = await session.execute(svc.published(select(model), model).order_by(*order))
        return result.scalars().all()

    testimonials = await rows(Testimonial, Testimonial.position, Testimonial.name)
    return CompanyPublic(
        team=[
            TeamMemberPublic.from_model(r)
            for r in await rows(TeamMember, TeamMember.position, TeamMember.name)
        ],
        credentials=[
            CredentialPublic.from_model(r)
            for r in await rows(Credential, Credential.position, Credential.name)
        ],
        testimonials=[
            TestimonialPublic.from_model(r) for r in testimonials if r.permission_confirmed
        ],
        milestones=[
            MilestonePublic.from_model(r)
            for r in await rows(Milestone, Milestone.position, Milestone.year)
        ],
    )


@router.get("/offices", response_model=list[OfficePublic])
async def list_offices(session: DbSession) -> list[OfficePublic]:
    result = await session.execute(
        select(Office).where(Office.is_active.is_(True)).order_by(Office.position, Office.city)
    )
    return [OfficePublic.from_model(row) for row in result.scalars().all()]


# ------------------------------------------------------------- search/facets
@router.get("/search", response_model=list[SearchResult])
async def search(
    session: DbSession,
    q: str | None = None,
    kind: str | None = None,
    sort: str = "relevance",
) -> list[SearchResult]:
    rows = await svc.search(session, q=q, kind=kind, sort=sort)
    return [SearchResult.model_validate(row) for row in rows]


@router.get("/meta/facets")
async def facets(session: DbSession) -> dict:
    """Option lists and counts for every filter control on the site."""
    return await svc.site_facets(session)
