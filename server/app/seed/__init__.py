"""Database seeding.

Two tiers, deliberately separate:

* `seed_core()` — permissions, roles, the first administrator, licence tiers,
  pipelines, workflows, email templates, menus and settings. This is **required
  configuration**, safe and idempotent, and should run on every deploy.
* `seed_demo()` — the demo catalogue exported from the React client. Content for
  an empty environment; never run against a production database that has real
  content in it.

Everything is upsert-by-natural-key, so re-running adds what is missing and
leaves edited rows alone.
"""

from __future__ import annotations

import json
import logging
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

from slugify import slugify
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.security import hash_password
from app.models.auth import Permission, Role, User
from app.models.automation import EmailTemplate, Workflow, WorkflowAction
from app.models.catalog import (
    BlogPost,
    FloorPlan,
    JobOpening,
    PlanFile,
    Project,
    Service,
    TurnkeyProject,
)
from app.models.cms import Menu, MenuItem, Redirect, SiteSetting, Tag
from app.models.commerce import LicenceTierConfig
from app.models.crm import Pipeline, PipelineStage
from app.models.enums import PublishState, TagKind
from app.models.erp import CostCode
from app.seed.permissions import PERMISSIONS, ROLES
from app.seed.workflows import EMAIL_TEMPLATES, WORKFLOWS

logger = logging.getLogger("app.seed")

DATA_FILE = Path(__file__).parent / "data" / "demo.json"
# The practice's real service taxonomy. A copy of client/src/data/services.json;
# tests/test_content.py fails if the two drift.
SERVICES_FILE = Path(__file__).parent / "data" / "services.json"

# Slugs the first version of the site used, and where each one went.
RETIRED_SERVICES = {
    "structural-planning": "/expertise/structural-engineering",
    "turnkey-development": "/expertise/real-estate-development",
    "consultancy": "/expertise",
    "renovation": "/expertise",
}


# ------------------------------------------------------------------ helpers
async def _existing(session: AsyncSession, model: Any, column: Any) -> dict[str, Any]:
    """Map a natural key to its row, so seeding is one query per table."""
    result = await session.execute(select(model))
    return {str(getattr(row, column.key)): row for row in result.scalars().unique().all()}


async def _tag(session: AsyncSession, cache: dict, kind: str, name: str) -> Tag:
    key = f"{kind}:{name}"
    if key not in cache:
        cache[key] = Tag(kind=kind, name=name, slug=slugify(f"{kind}-{name}"))
        session.add(cache[key])
    return cache[key]


def _parse_date(value: Any) -> date | None:
    if not value:
        return None
    try:
        return date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


# --------------------------------------------------------------------- core
async def seed_permissions(session: AsyncSession) -> None:
    """Permission rows, including the wildcards the default roles rely on."""
    wildcards = sorted(
        {code for role in ROLES.values() for code in role["permissions"] if code.endswith("*")}
    )
    catalogue = list(PERMISSIONS) + [
        (
            code,
            "Full access" if code == "*" else f"All {code.split('.')[0]} permissions",
            "system" if code == "*" else code.split(".")[0],
        )
        for code in wildcards
    ]

    existing = await _existing(session, Permission, Permission.code)
    for code, label, module in catalogue:
        if code in existing:
            existing[code].label = label
            continue
        session.add(Permission(code=code, label=label, module=module))

    await session.flush()


async def seed_roles(session: AsyncSession) -> None:
    permissions = await _existing(session, Permission, Permission.code)
    result = await session.execute(select(Role).options(selectinload(Role.permissions)))
    existing = {role.name: role for role in result.scalars().unique().all()}

    for name, spec in ROLES.items():
        role = existing.get(name)
        if role is None:
            role = Role(name=name)
            session.add(role)

        role.label = spec["label"]
        role.description = spec["description"]
        role.is_system = spec["is_system"]
        role.permissions = [permissions[code] for code in spec["permissions"] if code in permissions]

    await session.flush()


async def seed_superuser(session: AsyncSession) -> User | None:
    """Create the first administrator, once.

    If the account already exists its password is left alone — re-running the
    seed on a live system must never reset a credential someone is using.
    """
    email = settings.first_superuser_email.strip().lower()
    result = await session.execute(select(User).where(User.email == email))
    if result.scalar_one_or_none() is not None:
        return None

    roles = await session.execute(select(Role).where(Role.name == "administrator"))
    user = User(
        email=email,
        hashed_password=hash_password(settings.first_superuser_password),
        full_name=settings.first_superuser_name,
        job_title="Administrator",
        is_active=True,
        is_superuser=True,
    )
    user.roles = list(roles.scalars().all())

    session.add(user)
    await session.flush()
    logger.info("Created the first administrator: %s", email)
    return user


async def seed_licence_tiers(session: AsyncSession, tiers: list[dict] | None) -> None:
    """Marketplace pricing.

    `includes_source_files` is the field that actually gates DWG/DXF/RVT
    downloads, so it is set from the tier's own rights rather than inferred.
    """
    existing = await _existing(session, LicenceTierConfig, LicenceTierConfig.key)
    source = tiers or [
        {"id": "personal", "name": "Personal", "mult": 1, "blurb": "", "includes": [], "excludes": []},
        {"id": "commercial", "name": "Commercial", "mult": 2.5, "blurb": "", "includes": [], "excludes": []},
        {"id": "extended", "name": "Extended", "mult": 5, "blurb": "", "includes": [], "excludes": []},
    ]

    rights = {
        "personal": {"max_builds": 1, "client_work": False, "modify": False, "source": False, "months": 6},
        "commercial": {"max_builds": 5, "client_work": True, "modify": True, "source": True, "months": 12},
        "extended": {"max_builds": None, "client_work": True, "modify": True, "source": True, "months": 36},
    }

    for position, spec in enumerate(source):
        key = spec["id"]
        tier = existing.get(key)
        if tier is None:
            tier = LicenceTierConfig(key=key)
            session.add(tier)

        grant = rights.get(key, rights["personal"])
        tier.name = spec["name"]
        tier.multiplier = spec["mult"]
        tier.blurb = spec.get("blurb", "")
        tier.is_popular = bool(spec.get("popular"))
        tier.includes = spec.get("includes", [])
        tier.excludes = spec.get("excludes", [])
        tier.position = position
        tier.max_builds = grant["max_builds"]
        tier.allows_client_work = grant["client_work"]
        tier.allows_modification = grant["modify"]
        tier.includes_source_files = grant["source"]
        tier.update_months = grant["months"]

    await session.flush()


async def seed_pipeline(session: AsyncSession) -> None:
    """The default sales pipeline.

    Probabilities drive the weighted forecast and `stale_after_days` drives the
    nudge workflow, so both are real configuration rather than decoration.
    """
    result = await session.execute(
        select(Pipeline).where(Pipeline.key == "default").options(selectinload(Pipeline.stages))
    )
    if result.unique().scalar_one_or_none() is not None:
        return

    pipeline = Pipeline(key="default", name="Studio Pipeline", is_default=True)
    stages = [
        ("qualification", "Qualification", 10, 7, False, False),
        ("discovery", "Discovery & Site Visit", 25, 10, False, False),
        ("proposal", "Proposal Issued", 45, 14, False, False),
        ("negotiation", "Negotiation", 70, 10, False, False),
        ("won", "Won", 100, 365, True, False),
        ("lost", "Lost", 0, 365, False, True),
    ]
    pipeline.stages = [
        PipelineStage(
            key=key,
            name=name,
            position=index,
            probability=probability,
            stale_after_days=stale,
            is_won=won,
            is_lost=lost,
        )
        for index, (key, name, probability, stale, won, lost) in enumerate(stages)
    ]

    session.add(pipeline)
    await session.flush()


async def seed_workflows(session: AsyncSession) -> None:
    templates = await _existing(session, EmailTemplate, EmailTemplate.key)
    for spec in EMAIL_TEMPLATES:
        template = templates.get(spec["key"])
        if template is None:
            template = EmailTemplate(key=spec["key"])
            session.add(template)
        template.name = spec["name"]
        template.subject = spec["subject"]
        template.body = spec["body"]
        template.variables = spec["variables"]
        template.is_active = True

    result = await session.execute(select(Workflow).options(selectinload(Workflow.actions)))
    existing = {row.key: row for row in result.scalars().unique().all()}

    for spec in WORKFLOWS:
        if spec["key"] in existing:
            continue  # never overwrite a workflow an administrator has tuned

        workflow = Workflow(
            key=spec["key"],
            name=spec["name"],
            description=spec["description"],
            trigger_kind=spec["trigger_kind"],
            trigger_event=spec.get("trigger_event"),
            conditions=spec.get("conditions", []),
            is_system=True,
            is_active=True,
        )
        workflow.actions = [
            WorkflowAction(
                position=index,
                kind=action["kind"],
                name=action.get("name", ""),
                config=action.get("config", {}),
                conditions=action.get("conditions", []),
            )
            for index, action in enumerate(spec["actions"])
        ]
        session.add(workflow)

    await session.flush()


async def seed_cost_codes(session: AsyncSession) -> None:
    """A construction chart of accounts to cost against from day one."""
    codes = [
        ("01", "Preliminaries & Site Setup", "preliminaries", "lump"),
        ("02", "Earthwork & Excavation", "substructure", "cum"),
        ("03", "Foundation & Footings", "substructure", "cum"),
        ("04", "RCC Framework", "superstructure", "cum"),
        ("05", "Masonry & Blockwork", "superstructure", "sqm"),
        ("06", "Waterproofing", "envelope", "sqm"),
        ("07", "Plastering & Render", "finishes", "sqm"),
        ("08", "Flooring & Tiling", "finishes", "sqm"),
        ("09", "Joinery — Doors & Windows", "finishes", "nos"),
        ("10", "Painting & Coatings", "finishes", "sqm"),
        ("11", "Plumbing & Sanitary", "mep", "lump"),
        ("12", "Electrical & Low Voltage", "mep", "lump"),
        ("13", "HVAC", "mep", "lump"),
        ("14", "Lifts & Vertical Transport", "mep", "nos"),
        ("15", "Fire Protection", "mep", "lump"),
        ("16", "Façade & Glazing", "envelope", "sqm"),
        ("17", "Landscape & Hardscape", "external", "sqm"),
        ("18", "Professional Fees", "soft", "lump"),
        ("19", "Statutory Approvals", "soft", "lump"),
        ("20", "Contingency", "soft", "lump"),
    ]

    existing = await _existing(session, CostCode, CostCode.code)
    for code, name, category, unit in codes:
        if code not in existing:
            session.add(CostCode(code=code, name=name, category=category, unit=unit))

    await session.flush()


async def seed_settings(session: AsyncSession) -> None:
    """Site settings.

    `is_public` is the flag the public `/settings` endpoint filters on — the same
    table also holds keys that must never be served, so the default is False.
    """
    entries = [
        ("site.name", "Indraprastha Engineers & Architects", "general", "Studio name", True),
        ("site.tagline", "Architecture, engineering and real estate development", "general", "Tagline", True),
        (
            "site.description",
            "Architecture, engineering and real estate development, with more "
            "than 25 years of organisational experience.",
            "general",
            "Meta description",
            True,
        ),
        # Blank on purpose. The website shows a contact detail only once someone
        # at the practice has entered it here.
        ("contact.email", "", "contact", "Primary email", True),
        ("contact.phone", "", "contact", "Primary phone", True),
        ("contact.whatsapp", "", "contact", "WhatsApp number", True),
        ("contact.address", "", "contact", "Office address", True),
        (
            "social.links",
            {
                "linkedin": "",
                "instagram": "",
                "facebook": "",
                "youtube": "",
            },
            "social",
            "Social profiles",
            True,
        ),
        ("marketplace.currency", "INR", "marketplace", "Display currency", True),
        ("marketplace.tax_percent", 18, "marketplace", "GST applied at checkout", True),
        ("marketplace.preview_watermark", True, "marketplace", "Watermark locked previews", True),
        ("crm.autoassign", True, "crm", "Assign new leads automatically", False),
        ("crm.sla_default_hours", 24, "crm", "Default first-response SLA", False),
        ("erp.retention_percent", 5, "erp", "Default contract retention", False),
        ("erp.payment_terms_days", 30, "erp", "Default payment terms", False),
    ]

    existing = await _existing(session, SiteSetting, SiteSetting.key)
    for key, value, group, label, public in entries:
        if key in existing:
            continue
        session.add(
            SiteSetting(key=key, value=value, group=group, label=label, is_public=public)
        )

    await session.flush()


async def seed_menus(session: AsyncSession) -> None:
    result = await session.execute(select(Menu).options(selectinload(Menu.items)))
    existing = {row.key: row for row in result.scalars().unique().all()}

    menus = {
        "primary": [
            ("Home", "/"),
            ("About Us", "/about"),
            ("Expertise", "/expertise"),
            ("Our Work", "/work"),
            ("Who We Serve", "/who-we-serve"),
            ("Developments", "/developments"),
            ("Contact", "/contact"),
        ],
        "footer": [
            ("Privacy", "/privacy"),
            ("Terms", "/terms"),
            ("Careers", "/careers"),
            ("Contact", "/contact"),
        ],
    }

    for key, items in menus.items():
        if key in existing:
            continue
        menu = Menu(key=key, label=key.title())
        menu.items = [
            MenuItem(label=label, path=path, position=index)
            for index, (label, path) in enumerate(items)
        ]
        session.add(menu)

    await session.flush()


async def seed_services(session: AsyncSession) -> None:
    """The eight services, and redirects from the slugs they replaced.

    Real content, so it ships with every deploy. Rows an editor has touched are
    left alone, including retired ones: only untouched originals are archived.
    """
    existing = await _existing(session, Service, Service.slug)
    for position, spec in enumerate(json.loads(SERVICES_FILE.read_text(encoding="utf-8"))):
        if spec["id"] in existing and existing[spec["id"]].version > 1:
            continue
        service = existing.get(spec["id"]) or Service(slug=spec["id"])
        session.add(service)
        for field in ("name", "pillar", "icon", "tagline", "summary", "overview", "points",
                      "solves", "process", "deliverables", "faqs", "related"):
            setattr(service, field, spec[field])
        service.hero_url = None
        service.position = position
        service.state = PublishState.PUBLISHED
        service.published_at = service.published_at or datetime.now(UTC)

    for slug in RETIRED_SERVICES:
        old = existing.get(slug)
        if old is not None and old.version <= 1:
            old.state = PublishState.ARCHIVED

    redirects = await _existing(session, Redirect, Redirect.source_path)
    for slug, target in RETIRED_SERVICES.items():
        source = f"/services/{slug}"
        if source not in redirects:
            session.add(Redirect(source_path=source, target_path=target, note="Taxonomy change"))
    await session.flush()


async def seed_core(session: AsyncSession) -> None:
    """Everything the application needs to function. Safe on every deploy."""
    demo = _load_demo()

    await seed_permissions(session)
    await seed_roles(session)
    await seed_superuser(session)
    await seed_licence_tiers(session, demo.get("licenceTiers") if demo else None)
    await seed_pipeline(session)
    await seed_workflows(session)
    await seed_cost_codes(session)
    await seed_settings(session)
    await seed_menus(session)
    await seed_services(session)

    logger.info("Core seed complete")


# --------------------------------------------------------------------- demo
def _load_demo() -> dict[str, Any] | None:
    if not DATA_FILE.exists():
        logger.warning("No demo data at %s", DATA_FILE)
        return None
    return json.loads(DATA_FILE.read_text(encoding="utf-8"))


DEMO_DISCLOSURE = {
    "show_client_name": True,
    "show_exact_location": True,
    "show_testimonial": True,
    "show_results": True,
    "show_duration": True,
    "show_area": True,
    "show_documents": True,
    "show_status": True,
    "show_video": True,
    "show_gallery": True,
    "show_model": True,
    "client_authorization": "granted",
    "media_approved": True,
    "model_approved": True,
    "testimonial_approved": True,
    "location_approved": True,
    "approval_notes": "Demonstration record: invented content, no real client.",
}


async def seed_demo(session: AsyncSession) -> dict[str, int]:
    """Load the demo catalogue exported from the React client.

    The same records the front end shipped with, so switching the client from
    mocks to the live API shows identical content — which is what makes the
    cutover verifiable rather than a leap.
    """
    data = _load_demo()
    if data is None:
        return {}

    counts: dict[str, int] = {}
    tags: dict[str, Tag] = {}
    result = await session.execute(select(Tag))
    for tag in result.scalars().all():
        tags[f"{tag.kind}:{tag.name}"] = tag

    # Published so the pages have something to show, and marked so that nothing
    # can pass it off as real. Production never serves a sample.
    published = {
        "state": PublishState.PUBLISHED,
        "published_at": datetime.now(UTC),
        "is_sample": True,
    }

    # ---- services: real content, from seed_core
    await seed_services(session)
    # Re-query so the just-inserted rows come back with their relationship
    # collections loaded. Touching `service.projects` on a freshly flushed
    # object would otherwise emit a lazy SELECT outside the async greenlet.
    services = await _existing(session, Service, Service.slug)
    counts["services"] = len(services)

    # ---- completed projects
    projects = await _existing(session, Project, Project.slug)
    for spec in data["completedProjects"]:
        if spec["id"] in projects:
            continue
        project = Project(
            slug=spec["id"],
            name=spec["name"],
            client_name=spec.get("client", ""),
            location=spec.get("location", ""),
            city=spec.get("city", ""),
            type=spec.get("type", "Residential"),
            year=spec.get("year", date.today().year),
            area=spec.get("area", ""),
            area_sqft=_area_sqft(spec.get("area", "")),
            duration=spec.get("duration", ""),
            featured=bool(spec.get("featured")),
            cover_url=spec.get("cover"),
            excerpt=spec.get("excerpt", ""),
            overview=spec.get("overview", ""),
            challenge=spec.get("challenge", ""),
            approach=spec.get("approach", ""),
            architecture=spec.get("architecture", ""),
            engineering=spec.get("engineering", ""),
            execution=spec.get("execution", ""),
            highlights=spec.get("highlights", []),
            gallery=spec.get("gallery", []),
            quote=spec.get("quote", {}),
            # Demonstration records are invented — there is no real client to
            # protect — so they disclose everything, to show the full layout
            # in development. They are never served in production.
            **DEMO_DISCLOSURE,
            **published,
        )
        project.services = [
            services[key]
            for key in _service_slugs(spec.get("servicesUsed", []), services)
            if key in services
        ]
        session.add(project)
        projects[spec["id"]] = project
    await session.flush()
    counts["projects"] = len(projects)

    # Featured projects on each service, resolved now that both sides exist.
    for service in services.values():
        related = [p for p in projects.values() if service in p.services]
        if related and not service.featured_projects:
            service.featured_projects = related[:3]
    await session.flush()

    # ---- turn-key
    turnkey = await _existing(session, TurnkeyProject, TurnkeyProject.slug)
    for spec in data["turnkeyProjects"]:
        if spec["id"] in turnkey:
            continue
        project = TurnkeyProject(
            slug=spec["id"],
            name=spec["name"],
            status=spec.get("status", "planning"),
            stage=spec.get("stage", ""),
            progress=spec.get("progress", 0),
            location=spec.get("location", ""),
            city=spec.get("city", ""),
            property_type=spec.get("propertyType", ""),
            area_range=spec.get("areaRange", ""),
            area_min=spec.get("areaMin", 0),
            price_label=spec.get("priceLabel", ""),
            price_value=spec.get("priceValue", 0),
            possession=spec.get("possession", ""),
            possession_year=spec.get("possessionYear", 0),
            units=spec.get("units", 0),
            units_available=spec.get("unitsAvailable", 0),
            featured=bool(spec.get("featured")),
            cover_url=spec.get("cover"),
            excerpt=spec.get("excerpt", ""),
            overview=spec.get("overview", ""),
            architecture=spec.get("architecture", ""),
            specifications=spec.get("specifications", []),
            config_table=spec.get("configTable", []),
            location_advantages=spec.get("locationAdvantages", []),
            progress_items=spec.get("progressItems", []),
            gallery=spec.get("gallery", []),
            faqs=spec.get("faqs", []),
            **published,
        )
        for name in spec.get("amenities", []):
            project.tags.append(await _tag(session, tags, TagKind.AMENITY, name))
        for name in spec.get("configurations", []):
            project.tags.append(await _tag(session, tags, TagKind.CONFIGURATION, name))

        session.add(project)
        turnkey[spec["id"]] = project
    await session.flush()
    counts["turnkey"] = len(turnkey)

    # ---- floor plans
    plans = await _existing(session, FloorPlan, FloorPlan.slug)
    for spec in data["floorPlans"]:
        if spec["id"] in plans:
            continue
        plan = FloorPlan(
            slug=spec["id"],
            code=spec["code"],
            name=spec["name"],
            category=spec.get("category", ""),
            infrastructure=spec.get("infrastructure", ""),
            style=spec.get("style", ""),
            built_up_area=spec.get("builtUpArea", 0),
            carpet_area=spec.get("carpetArea", 0),
            dim_w=(spec.get("dim") or {}).get("w", 0),
            dim_d=(spec.get("dim") or {}).get("d", 0),
            floors=spec.get("floors", 1),
            bedrooms=spec.get("bedrooms", 0),
            bathrooms=spec.get("bathrooms", 0),
            facing=spec.get("facing", ""),
            price=spec.get("price", 0),
            mrp=spec.get("mrp", 0),
            rating=spec.get("rating", 0),
            reviews=spec.get("reviews", 0),
            sales=spec.get("sales", 0),
            author=spec.get("author", ""),
            released=_parse_date(spec.get("released")),
            featured=bool(spec.get("featured")),
            excerpt=spec.get("excerpt", ""),
            description=spec.get("description", ""),
            sample_room=spec.get("sampleRoom", 0),
            rooms=spec.get("rooms", []),
            **published,
        )
        for name in spec.get("flooring", []):
            plan.tags.append(await _tag(session, tags, TagKind.FLOORING, name))
        for name in spec.get("formats", []):
            plan.tags.append(await _tag(session, tags, TagKind.FILE_FORMAT, name))
        for name in spec.get("compliance", []):
            plan.tags.append(await _tag(session, tags, TagKind.COMPLIANCE, name))

        # File records describe the package. The bytes are attached separately
        # through the admin console, so a demo seed can never serve a real
        # drawing by accident.
        sizes = {"DWG": "4.2 MB", "DXF": "5.1 MB", "PDF": "2.8 MB", "RVT": "18.4 MB"}
        plan.files = [
            PlanFile(
                file_format=fmt,
                size_label=sizes.get(fmt, ""),
                description=f"{fmt} drawing set",
            )
            for fmt in spec.get("formats", [])
        ]

        session.add(plan)
        plans[spec["id"]] = plan
    await session.flush()
    counts["plans"] = len(plans)

    # ---- journal
    posts = await _existing(session, BlogPost, BlogPost.slug)
    for spec in data["blogPosts"]:
        if spec["id"] in posts:
            continue
        post = BlogPost(
            slug=spec["id"],
            title=spec["title"],
            category=spec.get("category", ""),
            published_on=_parse_date(spec.get("date")),
            read_time=spec.get("readTime", 5),
            author=spec.get("author", ""),
            author_role=spec.get("authorRole", ""),
            featured=bool(spec.get("featured")),
            cover_url=spec.get("cover"),
            excerpt=spec.get("excerpt", ""),
            body=spec.get("body", []),
            **published,
        )
        session.add(post)
        posts[spec["id"]] = post
    await session.flush()
    counts["journal"] = len(posts)

    # ---- careers
    jobs = await _existing(session, JobOpening, JobOpening.slug)
    for spec in data["jobs"]:
        if spec["id"] in jobs:
            continue
        posted = _parse_date(spec.get("posted"))
        job = JobOpening(
            slug=spec["id"],
            title=spec["title"],
            department=spec.get("department", ""),
            location=spec.get("location", ""),
            employment_type=spec.get("type", "Full-time"),
            experience=spec.get("experience", ""),
            salary_range=spec.get("salary", ""),
            posted_on=posted,
            closes_on=(posted + timedelta(days=60)) if posted else None,
            summary=spec.get("summary", ""),
            about=spec.get("about", ""),
            responsibilities=spec.get("responsibilities", []),
            requirements=spec.get("requirements", []),
            preferred=spec.get("preferred", []),
            **published,
        )
        session.add(job)
        jobs[spec["id"]] = job
    await session.flush()
    counts["jobs"] = len(jobs)

    await session.flush()
    logger.info("Demo seed complete: %s", counts)
    return counts


def _area_sqft(label: str) -> int:
    """Pull a number out of a display string like "42,000 sq.ft.".

    The client stores area as prose; the server needs it sortable.
    """
    digits = "".join(ch for ch in label.split("sq")[0] if ch.isdigit())
    return int(digits) if digits else 0


def _service_slugs(names: list[str], services: dict[str, Service]) -> list[str]:
    """Map the display names the catalogue uses back to service slugs."""
    by_name = {service.name: slug for slug, service in services.items()}
    return [by_name[name] for name in names if name in by_name]


async def is_empty(session: AsyncSession) -> bool:
    """True when there is no catalogue content — the demo seed's safety check."""
    result = await session.execute(select(func.count()).select_from(Project))
    return int(result.scalar() or 0) == 0
