"""Public catalogue queries: filtering, sorting, facets and search.

This is the server side of the contract documented in `client/README.md`. Every
filter the client can apply is implemented here as a real query, so the browser
never receives more rows than it asked for.
"""

from __future__ import annotations

from collections.abc import Sequence
from datetime import date
from typing import Any

from sqlalchemy import Select, and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.catalog import (
    BlogPost,
    FloorPlan,
    JobOpening,
    Project,
    Service,
    TurnkeyProject,
    plan_tags,
    project_services,
    turnkey_tags,
)
from app.models.cms import Tag
from app.models.enums import ClientAuthorization, PublishState, TagKind, TurnkeyStatus
from app.services import disclosure

# Sort weight for turn-key status: available stock first, sold out last.
STATUS_ORDER = {
    TurnkeyStatus.READY_TO_SELL: 0,
    TurnkeyStatus.UNDER_DEVELOPMENT: 1,
    TurnkeyStatus.COMING_SOON: 2,
    TurnkeyStatus.PLANNING: 3,
    TurnkeyStatus.SOLD_OUT: 4,
}

POSSESSION_BUCKETS = {
    "ready": lambda q: q.where(TurnkeyProject.possession == "Ready to move"),
    "2y": lambda q: q.where(TurnkeyProject.possession_year <= 2028),
    "later": lambda q: q.where(TurnkeyProject.possession_year >= 2029),
}

STAGE_BUCKETS = {
    "early": lambda q: q.where(TurnkeyProject.progress < 25),
    "mid": lambda q: q.where(TurnkeyProject.progress.between(25, 89)),
    "done": lambda q: q.where(TurnkeyProject.progress >= 90),
}


def published(query: Select, model: Any) -> Select:
    """Everything public endpoints may show: published, not deleted, and not
    demonstration content where that is hidden (always, in production)."""
    query = query.where(model.state == PublishState.PUBLISHED, model.deleted_at.is_(None))
    return query if settings.samples_visible else query.where(model.is_sample.is_(False))


def _like(term: str) -> str:
    return f"%{term.lower()}%"


async def _tag_ids(session: AsyncSession, kind: str, names: Sequence[str]) -> list[Any]:
    if not names:
        return []
    result = await session.execute(
        select(Tag.id).where(Tag.kind == kind, Tag.name.in_(list(names)))
    )
    return [row[0] for row in result.all()]


# ------------------------------------------------------------------ projects
async def list_projects(
    session: AsyncSession,
    *,
    q: str | None = None,
    type: str | None = None,
    city: str | None = None,
    year: str | None = None,
    service: str | None = None,
    status: str | None = None,
    sector: str | None = None,
    sort: str = "newest",
) -> list[Project]:
    query = published(select(Project), Project)

    if type:
        query = query.where(Project.type == type)
    if city:
        query = query.where(Project.city == city)
    if year and year.isdigit():
        query = query.where(Project.year == int(year))
    if service:
        query = query.join(project_services).join(Service).where(Service.name == service)
    if status:
        # A hidden status must not be discoverable by filtering on it.
        query = query.where(Project.status == status, Project.show_status.is_(True))
    if q:
        term = _like(q)
        # Only text a visitor could already read is searchable. Matching on a
        # private client name or address would confirm it to anyone who guessed.
        query = query.where(
            or_(
                func.lower(Project.name).like(term),
                func.lower(Project.city).like(term),
                func.lower(Project.public_location).like(term),
                func.lower(Project.excerpt).like(term),
                func.lower(Project.type).like(term),
                and_(
                    Project.show_exact_location.is_(True),
                    Project.location_approved.is_(True),
                    func.lower(Project.location).like(term),
                ),
                and_(
                    Project.show_client_name.is_(True),
                    Project.client_authorization == ClientAuthorization.GRANTED,
                    func.lower(Project.client_name).like(term),
                ),
            )
        )

    if sort == "oldest":
        query = query.order_by(Project.year.asc(), Project.name)
    elif sort == "featured":
        query = query.order_by(Project.featured.desc(), Project.year.desc())
    elif sort == "az":
        query = query.order_by(Project.name.asc())
    else:
        query = query.order_by(Project.year.desc(), Project.name)

    result = await session.execute(query)
    rows = list(result.scalars().unique().all())
    # `sectors` is a JSON list, which SQLite and PostgreSQL query differently.
    # A portfolio is hundreds of rows at most, so it is filtered here.
    return [p for p in rows if sector in (p.sectors or [])] if sector else rows


# ------------------------------------------------------------------ turn-key
async def list_turnkey(
    session: AsyncSession,
    *,
    q: str | None = None,
    status: Sequence[str] = (),
    propertyType: Sequence[str] = (),
    city: Sequence[str] = (),
    configuration: Sequence[str] = (),
    amenities: Sequence[str] = (),
    possession: Sequence[str] = (),
    stage: Sequence[str] = (),
    maxPrice: float | None = None,
    minArea: int | None = None,
    sort: str = "status",
) -> list[TurnkeyProject]:
    query = published(select(TurnkeyProject), TurnkeyProject)

    if status:
        query = query.where(TurnkeyProject.status.in_(list(status)))
    if propertyType:
        query = query.where(TurnkeyProject.property_type.in_(list(propertyType)))
    if city:
        query = query.where(TurnkeyProject.city.in_(list(city)))
    if maxPrice is not None:
        query = query.where(TurnkeyProject.price_value <= maxPrice)
    if minArea:
        query = query.where(TurnkeyProject.area_min >= minArea)

    # Configurations are OR: "2 BHK or 5 BHK".
    if configuration:
        ids = await _tag_ids(session, TagKind.CONFIGURATION, configuration)
        if not ids:
            return []
        query = query.where(
            TurnkeyProject.id.in_(
                select(turnkey_tags.c.turnkey_id).where(turnkey_tags.c.tag_id.in_(ids))
            )
        )

    # Amenities are AND: every requested amenity must be present.
    if amenities:
        ids = await _tag_ids(session, TagKind.AMENITY, amenities)
        if len(ids) != len(set(amenities)):
            return []
        for tag_id in ids:
            query = query.where(
                TurnkeyProject.id.in_(
                    select(turnkey_tags.c.turnkey_id).where(turnkey_tags.c.tag_id == tag_id)
                )
            )

    if possession:
        clauses = [POSSESSION_BUCKETS[key] for key in possession if key in POSSESSION_BUCKETS]
        if clauses:
            sub = published(select(TurnkeyProject.id), TurnkeyProject)
            ids: set[Any] = set()
            for clause in clauses:
                rows = await session.execute(clause(sub))
                ids.update(row[0] for row in rows.all())
            query = query.where(TurnkeyProject.id.in_(ids or [None]))

    if stage:
        clauses = [STAGE_BUCKETS[key] for key in stage if key in STAGE_BUCKETS]
        if clauses:
            sub = published(select(TurnkeyProject.id), TurnkeyProject)
            ids = set()
            for clause in clauses:
                rows = await session.execute(clause(sub))
                ids.update(row[0] for row in rows.all())
            query = query.where(TurnkeyProject.id.in_(ids or [None]))

    if q:
        term = _like(q)
        query = query.where(
            or_(
                func.lower(TurnkeyProject.name).like(term),
                func.lower(TurnkeyProject.location).like(term),
                func.lower(TurnkeyProject.city).like(term),
                func.lower(TurnkeyProject.property_type).like(term),
                func.lower(TurnkeyProject.excerpt).like(term),
            )
        )

    if sort == "price-asc":
        query = query.order_by(TurnkeyProject.price_value.asc())
    elif sort == "price-desc":
        query = query.order_by(TurnkeyProject.price_value.desc())
    elif sort == "possession":
        query = query.order_by(TurnkeyProject.possession_year.asc())
    elif sort == "az":
        query = query.order_by(TurnkeyProject.name.asc())

    result = await session.execute(query)
    items = list(result.scalars().unique().all())

    # Availability ordering is a business rule, not a column — sort in Python so
    # it stays identical across dialects.
    if sort not in {"price-asc", "price-desc", "possession", "az"}:
        items.sort(key=lambda p: (STATUS_ORDER.get(p.status, 9), p.possession_year or 9999))

    return items


# --------------------------------------------------------------- floor plans
async def list_plans(
    session: AsyncSession,
    *,
    q: str | None = None,
    category: str | None = None,
    infrastructure: Sequence[str] = (),
    flooring: Sequence[str] = (),
    formats: Sequence[str] = (),
    style: Sequence[str] = (),
    bedrooms: Sequence[str] = (),
    floors: Sequence[str] = (),
    minArea: int | None = None,
    maxArea: int | None = None,
    maxPrice: float | None = None,
    sort: str = "popular",
) -> list[FloorPlan]:
    query = published(select(FloorPlan), FloorPlan)

    if category:
        query = query.where(FloorPlan.category == category)
    if infrastructure:
        query = query.where(FloorPlan.infrastructure.in_(list(infrastructure)))
    if style:
        query = query.where(FloorPlan.style.in_(list(style)))
    if bedrooms:
        values = [int(b) for b in bedrooms if str(b).isdigit()]
        if values:
            query = query.where(FloorPlan.bedrooms.in_(values))
    if floors:
        values = [int(f) for f in floors if str(f).isdigit()]
        if values:
            query = query.where(FloorPlan.floors.in_(values))
    if minArea:
        query = query.where(FloorPlan.built_up_area >= minArea)
    if maxArea:
        query = query.where(FloorPlan.built_up_area <= maxArea)
    if maxPrice is not None:
        query = query.where(FloorPlan.price <= maxPrice)

    # Flooring is OR, formats are AND — mirrors the client's filter semantics.
    if flooring:
        ids = await _tag_ids(session, TagKind.FLOORING, flooring)
        if not ids:
            return []
        query = query.where(
            FloorPlan.id.in_(select(plan_tags.c.plan_id).where(plan_tags.c.tag_id.in_(ids)))
        )

    if formats:
        ids = await _tag_ids(session, TagKind.FILE_FORMAT, formats)
        if len(ids) != len(set(formats)):
            return []
        for tag_id in ids:
            query = query.where(
                FloorPlan.id.in_(select(plan_tags.c.plan_id).where(plan_tags.c.tag_id == tag_id))
            )

    if q:
        term = _like(q)
        query = query.where(
            or_(
                func.lower(FloorPlan.name).like(term),
                func.lower(FloorPlan.code).like(term),
                func.lower(FloorPlan.category).like(term),
                func.lower(FloorPlan.infrastructure).like(term),
                func.lower(FloorPlan.style).like(term),
                func.lower(FloorPlan.excerpt).like(term),
                func.lower(FloorPlan.author).like(term),
            )
        )

    order = {
        "newest": FloorPlan.released.desc(),
        "price-asc": FloorPlan.price.asc(),
        "price-desc": FloorPlan.price.desc(),
        "area-asc": FloorPlan.built_up_area.asc(),
        "area-desc": FloorPlan.built_up_area.desc(),
        "rating": FloorPlan.rating.desc(),
    }.get(sort, FloorPlan.sales.desc())

    result = await session.execute(query.order_by(order))
    return list(result.scalars().unique().all())


# -------------------------------------------------------------------- blogs
async def list_posts(
    session: AsyncSession,
    *,
    q: str | None = None,
    category: str | None = None,
    sort: str = "newest",
) -> list[BlogPost]:
    query = published(select(BlogPost), BlogPost)

    if category:
        query = query.where(BlogPost.category == category)
    if q:
        term = _like(q)
        query = query.where(
            or_(
                func.lower(BlogPost.title).like(term),
                func.lower(BlogPost.excerpt).like(term),
                func.lower(BlogPost.category).like(term),
                func.lower(BlogPost.author).like(term),
            )
        )

    if sort == "oldest":
        query = query.order_by(BlogPost.published_on.asc())
    elif sort == "shortest":
        query = query.order_by(BlogPost.read_time.asc())
    else:
        query = query.order_by(BlogPost.published_on.desc())

    result = await session.execute(query)
    return list(result.scalars().unique().all())


# ------------------------------------------------------------------ careers
async def list_jobs(
    session: AsyncSession,
    *,
    q: str | None = None,
    department: str | None = None,
    location: str | None = None,
    type: str | None = None,
) -> list[JobOpening]:
    query = published(select(JobOpening), JobOpening)

    if department:
        query = query.where(JobOpening.department == department)
    if location:
        query = query.where(JobOpening.location == location)
    if type:
        query = query.where(JobOpening.employment_type == type)
    if q:
        term = _like(q)
        query = query.where(
            or_(
                func.lower(JobOpening.title).like(term),
                func.lower(JobOpening.department).like(term),
                func.lower(JobOpening.location).like(term),
                func.lower(JobOpening.summary).like(term),
                func.lower(JobOpening.experience).like(term),
            )
        )

    result = await session.execute(query.order_by(JobOpening.posted_on.desc()))
    return list(result.scalars().unique().all())


async def list_services(session: AsyncSession) -> list[Service]:
    result = await session.execute(
        published(select(Service), Service).order_by(Service.position, Service.name)
    )
    return list(result.scalars().unique().all())


# ------------------------------------------------------------------- facets
async def _count_by(session: AsyncSession, column: Any, model: Any) -> dict[str, int]:
    result = await session.execute(
        published(select(column, func.count()), model).group_by(column)
    )
    return {str(key): int(count) for key, count in result.all() if key is not None}


async def _distinct(session: AsyncSession, column: Any, model: Any) -> list[str]:
    result = await session.execute(published(select(column).distinct(), model))
    return sorted({str(row[0]) for row in result.all() if row[0] is not None})


async def _tag_counts(session: AsyncSession, kind: str, assoc: Any, owner: Any) -> dict[str, int]:
    query = (
        select(Tag.name, func.count())
        .select_from(Tag)
        .join(assoc, assoc.c.tag_id == Tag.id)
        .join(owner, owner.id == list(assoc.c)[0])
        .where(Tag.kind == kind)
    )
    result = await session.execute(published(query, owner).group_by(Tag.name))
    return {str(name): int(count) for name, count in result.all()}


async def site_facets(session: AsyncSession) -> dict[str, Any]:
    """Everything the listing pages need to build their filter controls."""
    # ---- projects
    project_total = await session.execute(
        published(select(func.count()).select_from(Project), Project)
    )
    area_sum = await session.execute(
        # Only areas approved for display count towards the public total.
        published(select(func.coalesce(func.sum(Project.area_sqft), 0)), Project).where(
            Project.show_area.is_(True)
        )
    )
    service_names = await session.execute(
        published(
            select(Service.name)
            .join(project_services)
            .join(Project, Project.id == project_services.c.project_id),
            Project,
        ).distinct()
    )

    # ---- turn-key
    turnkey_total = await session.execute(
        published(select(func.count()).select_from(TurnkeyProject), TurnkeyProject)
    )
    ready_count = await session.execute(
        published(select(func.count()).select_from(TurnkeyProject), TurnkeyProject).where(
            TurnkeyProject.status == TurnkeyStatus.READY_TO_SELL
        )
    )
    units_sum = await session.execute(
        published(select(func.coalesce(func.sum(TurnkeyProject.units), 0)), TurnkeyProject)
    )

    # ---- plans
    plan_total = await session.execute(
        published(select(func.count()).select_from(FloorPlan), FloorPlan)
    )
    sales_sum = await session.execute(
        published(select(func.coalesce(func.sum(FloorPlan.sales), 0)), FloorPlan)
    )

    # ---- blog
    blog_total = await session.execute(
        published(select(func.count()).select_from(BlogPost), BlogPost)
    )
    featured_post = await session.execute(
        published(select(BlogPost.slug), BlogPost)
        .order_by(BlogPost.featured.desc(), BlogPost.published_on.desc())
        .limit(1)
    )

    # ---- jobs
    job_total = await session.execute(
        published(select(func.count()).select_from(JobOpening), JobOpening)
    )

    amenity_counts = await _tag_counts(session, TagKind.AMENITY, turnkey_tags, TurnkeyProject)
    config_counts = await _tag_counts(session, TagKind.CONFIGURATION, turnkey_tags, TurnkeyProject)
    flooring_counts = await _tag_counts(session, TagKind.FLOORING, plan_tags, FloorPlan)
    format_counts = await _tag_counts(session, TagKind.FILE_FORMAT, plan_tags, FloorPlan)

    return {
        "projects": {
            "types": await _distinct(session, Project.type, Project),
            "cities": await _distinct(session, Project.city, Project),
            "years": sorted(
                (str(y) for y in await _distinct(session, Project.year, Project)), reverse=True
            ),
            "services": sorted({row[0] for row in service_names.all()}),
            "total": int(project_total.scalar() or 0),
            "totalAreaK": round(float(area_sum.scalar() or 0) / 1000),
        },
        "turnkey": {
            "propertyTypes": await _distinct(session, TurnkeyProject.property_type, TurnkeyProject),
            "cities": await _distinct(session, TurnkeyProject.city, TurnkeyProject),
            "configurations": sorted(config_counts),
            "amenities": sorted(amenity_counts),
            "statusCounts": await _count_by(session, TurnkeyProject.status, TurnkeyProject),
            "propertyTypeCounts": await _count_by(
                session, TurnkeyProject.property_type, TurnkeyProject
            ),
            "cityCounts": await _count_by(session, TurnkeyProject.city, TurnkeyProject),
            "total": int(turnkey_total.scalar() or 0),
            "readyCount": int(ready_count.scalar() or 0),
            "totalUnits": int(units_sum.scalar() or 0),
        },
        "plans": {
            "categories": await _distinct(session, FloorPlan.category, FloorPlan),
            "infrastructure": await _distinct(session, FloorPlan.infrastructure, FloorPlan),
            "styles": await _distinct(session, FloorPlan.style, FloorPlan),
            "bedrooms": sorted(
                str(b) for b in await _distinct(session, FloorPlan.bedrooms, FloorPlan) if b != "0"
            ),
            "floors": sorted(str(f) for f in await _distinct(session, FloorPlan.floors, FloorPlan)),
            "formats": ["DWG", "DXF", "PDF", "RVT"],
            "flooring": sorted(flooring_counts),
            "categoryCounts": await _count_by(session, FloorPlan.category, FloorPlan),
            "infrastructureCounts": await _count_by(session, FloorPlan.infrastructure, FloorPlan),
            "styleCounts": await _count_by(session, FloorPlan.style, FloorPlan),
            "bedroomCounts": await _count_by(session, FloorPlan.bedrooms, FloorPlan),
            "floorCounts": await _count_by(session, FloorPlan.floors, FloorPlan),
            "formatCounts": format_counts,
            "flooringCounts": flooring_counts,
            "total": int(plan_total.scalar() or 0),
            "totalSales": int(sales_sum.scalar() or 0),
        },
        "blog": {
            "categories": await _distinct(session, BlogPost.category, BlogPost),
            "categoryCounts": await _count_by(session, BlogPost.category, BlogPost),
            "total": int(blog_total.scalar() or 0),
            "featuredId": featured_post.scalar() or "",
        },
        "jobs": {
            "departments": await _distinct(session, JobOpening.department, JobOpening),
            "locations": await _distinct(session, JobOpening.location, JobOpening),
            "types": await _distinct(session, JobOpening.employment_type, JobOpening),
            "departmentCounts": await _count_by(session, JobOpening.department, JobOpening),
            "total": int(job_total.scalar() or 0),
        },
    }


# ------------------------------------------------------------------- search
KIND_ORDER = {"project": 0, "turnkey": 1, "plan": 2, "service": 3, "blog": 4}


async def search(
    session: AsyncSession, *, q: str | None = None, kind: str | None = None, sort: str = "relevance"
) -> list[dict[str, Any]]:
    """Cross-content search.

    Scored in Python over a small candidate set. At larger volume this becomes a
    Postgres full-text index or a dedicated search service; the response shape
    would not change.
    """
    term = (q or "").strip().lower()
    results: list[dict[str, Any]] = []

    def add(kind_name: str, obj: Any, title: str, excerpt: str, haystack: str, image: str | None):
        score = 0
        if term:
            title_lower = title.lower()
            if term in title_lower:
                score += 12
            if title_lower.startswith(term):
                score += 6
            if term in excerpt.lower():
                score += 5
            score += min(haystack.lower().count(term), 6)
            if score == 0:
                return
        else:
            score = 1

        results.append(
            {
                "kind": kind_name,
                "id": obj.slug,
                "title": title,
                "excerpt": excerpt,
                "image": image,
                "href": {
                    "project": f"/work/{obj.slug}",
                    "turnkey": f"/developments/{obj.slug}",
                    "plan": f"/floor-plans/{obj.slug}",
                    "service": f"/expertise/{obj.slug}",
                    "blog": f"/journal/{obj.slug}",
                }[kind_name],
                "score": score,
            }
        )

    for project in await list_projects(session):
        add(
            "project",
            project,
            project.name,
            project.excerpt,
            " ".join(
                [
                    project.name,
                    project.city,
                    disclosure.public_location(project),
                    project.overview or "",
                ]
            ),
            disclosure.safe_public_url(project.cover_url),
        )

    for tk in await list_turnkey(session):
        add(
            "turnkey",
            tk,
            tk.name,
            f"{tk.location} · {tk.property_type} · from {tk.price_label}",
            " ".join([tk.name, tk.city, tk.location, tk.overview or ""]),
            tk.cover_url,
        )

    for plan in await list_plans(session):
        add(
            "plan",
            plan,
            plan.name,
            f"{plan.code} · {plan.infrastructure} · {plan.built_up_area:,} sq.ft.",
            " ".join([plan.name, plan.code, plan.category, plan.description or ""]),
            None,
        )

    for service in await list_services(session):
        add(
            "service",
            service,
            service.name,
            service.summary,
            " ".join([service.name, service.tagline, service.overview or ""]),
            service.hero_url,
        )

    for post in await list_posts(session):
        body = " ".join(block.get("text", "") for block in (post.body or []))
        add("blog", post, post.title, post.excerpt, f"{post.title} {post.category} {body}", post.cover_url)

    if kind:
        results = [r for r in results if r["kind"] == kind]

    if sort == "az":
        results.sort(key=lambda r: r["title"])
    elif sort == "type":
        results.sort(key=lambda r: (KIND_ORDER.get(r["kind"], 9), r["title"]))
    else:
        results.sort(key=lambda r: -r["score"])

    return results


def is_future(value: date | None) -> bool:
    return bool(value and value > date.today())
