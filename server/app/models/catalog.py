"""Public catalogue: the content types the marketing site renders.

Field names mirror `client/src/types/index.ts` so the public serialisers are a
near-identity mapping. The client addresses records by slug (`"aranya-residence"`),
so every model carries a unique slug exposed publicly as `id`.

Value objects that are always read with their parent and never queried on their
own (highlights, gallery, spec rows) are stored as JSON. Anything a visitor can
*filter* by is a real column or a `Tag` association, so facets stay a GROUP BY.
"""

from __future__ import annotations

import uuid
from datetime import date

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Table,
    Text,
    false,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.types import GUID, JSONType, SoftDeleteMixin, TimestampMixin, UUIDMixin
from app.models.cms import PublishableMixin, Tag
from app.models.enums import ClientAuthorization, ProjectStatus, TurnkeyStatus

# ------------------------------------------------------------- associations
project_services = Table(
    "project_services",
    Base.metadata,
    Column("project_id", GUID(), ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True),
    Column("service_id", GUID(), ForeignKey("services.id", ondelete="CASCADE"), primary_key=True),
)

turnkey_tags = Table(
    "turnkey_tags",
    Base.metadata,
    Column(
        "turnkey_id", GUID(), ForeignKey("turnkey_projects.id", ondelete="CASCADE"), primary_key=True
    ),
    Column("tag_id", GUID(), ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True),
)

plan_tags = Table(
    "plan_tags",
    Base.metadata,
    Column("plan_id", GUID(), ForeignKey("floor_plans.id", ondelete="CASCADE"), primary_key=True),
    Column("tag_id", GUID(), ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True),
)

service_projects = Table(
    "service_featured_projects",
    Base.metadata,
    Column("service_id", GUID(), ForeignKey("services.id", ondelete="CASCADE"), primary_key=True),
    Column("project_id", GUID(), ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True),
)


class Service(UUIDMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin, Base):
    __tablename__ = "services"

    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160), index=True)
    # design | engineering | development — the three business pillars.
    pillar: Mapped[str] = mapped_column(
        String(20), default="engineering", server_default="engineering", index=True
    )
    icon: Mapped[str] = mapped_column(String(40), default="compass")
    tagline: Mapped[str] = mapped_column(String(240), default="")
    summary: Mapped[str] = mapped_column(Text, default="")
    hero_url: Mapped[str | None] = mapped_column(String(600), default=None)
    overview: Mapped[str] = mapped_column(Text, default="")

    points: Mapped[list] = mapped_column(JSONType, default=list)          # list[str]
    solves: Mapped[list] = mapped_column(JSONType, default=list)          # list[str]
    process: Mapped[list] = mapped_column(JSONType, default=list)         # [{title, desc}]
    deliverables: Mapped[list] = mapped_column(JSONType, default=list)    # list[str]
    related: Mapped[list | None] = mapped_column(JSONType, default=list)  # list[slug]
    faqs: Mapped[list] = mapped_column(JSONType, default=list)            # [{q, a}]

    position: Mapped[int] = mapped_column(Integer, default=0, index=True)

    projects: Mapped[list[Project]] = relationship(
        secondary=project_services, back_populates="services", lazy="selectin"
    )
    featured_projects: Mapped[list[Project]] = relationship(
        secondary=service_projects, lazy="selectin"
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Service {self.slug}>"


class Project(UUIDMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin, Base):
    """A commissioned project — presented as a case study.

    `status` and `scope` are what keep the portfolio truthful: the first says
    whether it was built, the second says which part of it this practice did.
    """

    __tablename__ = "projects"
    __table_args__ = (Index("ix_projects_type_year", "type", "year"),)

    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200), index=True)
    client_name: Mapped[str] = mapped_column(String(160), default="")

    location: Mapped[str] = mapped_column(String(200), default="")
    city: Mapped[str] = mapped_column(String(80), index=True)
    type: Mapped[str] = mapped_column(String(40), index=True)
    year: Mapped[int] = mapped_column(Integer, index=True)

    # completed | ongoing | proposed | conceptual
    status: Mapped[str] = mapped_column(
        String(20),
        default=ProjectStatus.COMPLETED,
        server_default=ProjectStatus.COMPLETED.value,
        index=True,
    )
    # What this practice was responsible for, in plain words. Never implied.
    scope: Mapped[str | None] = mapped_column(Text, default=None)
    # Client segments beyond `type`: government, corporate, healthcare…
    sectors: Mapped[list | None] = mapped_column(JSONType, default=list)   # list[str]
    video_url: Mapped[str | None] = mapped_column(String(600), default=None)
    documents: Mapped[list | None] = mapped_column(JSONType, default=list) # [{title, url}]

    area: Mapped[str] = mapped_column(String(60), default="")
    area_sqft: Mapped[int] = mapped_column(Integer, default=0, index=True)
    duration: Mapped[str] = mapped_column(String(60), default="")

    featured: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    cover_url: Mapped[str | None] = mapped_column(String(600), default=None)
    excerpt: Mapped[str] = mapped_column(Text, default="")

    # Case-study narrative sections.
    overview: Mapped[str] = mapped_column(Text, default="")
    challenge: Mapped[str] = mapped_column(Text, default="")
    approach: Mapped[str] = mapped_column(Text, default="")
    architecture: Mapped[str] = mapped_column(Text, default="")
    engineering: Mapped[str] = mapped_column(Text, default="")
    execution: Mapped[str] = mapped_column(Text, default="")

    highlights: Mapped[list] = mapped_column(JSONType, default=list)   # [{value, label}]
    gallery: Mapped[list] = mapped_column(JSONType, default=list)      # list[str]
    quote: Mapped[dict] = mapped_column(JSONType, default=dict)        # {text, cite}
    # An interactive 3D model (GLB) and the render shown while it loads.
    model_url: Mapped[str | None] = mapped_column(String(600), default=None)
    model_poster_url: Mapped[str | None] = mapped_column(String(600), default=None)

    # ---- Written for the website. Shown whenever filled in: an editor typing
    # into a field labelled "public" is the decision to publish it.
    # A neighbourhood or district — never the street address.
    public_location: Mapped[str] = mapped_column(String(200), default="", server_default=text("''"))
    # A map link the client has approved; published only with location approval.
    public_map_url: Mapped[str | None] = mapped_column(String(600), default=None)
    # A public summary of the brief, in place of the client's own requirements.
    public_brief: Mapped[str] = mapped_column(Text, default="", server_default=text("''"))
    # Curated qualitative highlights: list[str].
    public_highlights: Mapped[list | None] = mapped_column(JSONType, default=list)
    # Outcomes and achievements; published only when results are switched on.
    results: Mapped[str] = mapped_column(Text, default="", server_default=text("''"))

    # ---- Internal only. Never serialised by any public endpoint.
    requirements: Mapped[str] = mapped_column(Text, default="", server_default=text("''"))

    # ---- Disclosure. Publishing a project does not publish everything in it:
    # each sensitive part needs its own switch, and some also need the approval
    # below. All default to hidden, so adding these columns hid nothing that
    # was not already at risk and revealed nothing new.
    # See app/services/disclosure.py for the rules.
    show_client_name: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    show_exact_location: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    show_testimonial: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    show_results: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    show_duration: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    show_area: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    show_documents: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    show_status: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    show_video: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    show_gallery: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    show_model: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )

    # ---- Approval record: what the client actually agreed to.
    # none | requested | granted | declined
    client_authorization: Mapped[str] = mapped_column(
        String(20),
        default=ClientAuthorization.NONE,
        server_default=ClientAuthorization.NONE.value,
        nullable=False,
    )
    media_approved: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    testimonial_approved: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    location_approved: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    # A 3D model shows the building's form more completely than any photograph,
    # so it has its own approval: agreeing to photos is not agreeing to this.
    model_approved: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    # Who agreed, when, and how (email, signed release…). Internal only.
    approval_notes: Mapped[str] = mapped_column(Text, default="", server_default=text("''"))

    services: Mapped[list[Service]] = relationship(
        secondary=project_services, back_populates="projects", lazy="selectin"
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Project {self.slug}>"


class TurnkeyProject(UUIDMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin, Base):
    """A development we fund, build and sell ourselves."""

    __tablename__ = "turnkey_projects"
    __table_args__ = (Index("ix_turnkey_status_price", "status", "price_value"),)

    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200), index=True)

    status: Mapped[str] = mapped_column(
        String(30), default=TurnkeyStatus.PLANNING, index=True
    )
    stage: Mapped[str] = mapped_column(String(160), default="")
    progress: Mapped[int] = mapped_column(Integer, default=0, index=True)

    location: Mapped[str] = mapped_column(String(200), default="")
    city: Mapped[str] = mapped_column(String(80), index=True)
    property_type: Mapped[str] = mapped_column(String(80), index=True)

    area_range: Mapped[str] = mapped_column(String(80), default="")
    area_min: Mapped[int] = mapped_column(Integer, default=0, index=True)

    price_label: Mapped[str] = mapped_column(String(60), default="")
    # Crore, matching the client's slider. Exact decimal, never a float.
    price_value: Mapped[float] = mapped_column(Numeric(10, 2), default=0, index=True)

    possession: Mapped[str] = mapped_column(String(60), default="")
    possession_year: Mapped[int] = mapped_column(Integer, default=0, index=True)

    units: Mapped[int] = mapped_column(Integer, default=0)
    units_available: Mapped[int] = mapped_column(Integer, default=0)

    featured: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    cover_url: Mapped[str | None] = mapped_column(String(600), default=None)
    excerpt: Mapped[str] = mapped_column(Text, default="")
    overview: Mapped[str] = mapped_column(Text, default="")
    architecture: Mapped[str] = mapped_column(Text, default="")

    specifications: Mapped[list] = mapped_column(JSONType, default=list)        # [{k, v}]
    config_table: Mapped[list] = mapped_column(JSONType, default=list)          # [{config, ...}]
    location_advantages: Mapped[list] = mapped_column(JSONType, default=list)   # [{name, dist}]
    progress_items: Mapped[list] = mapped_column(JSONType, default=list)        # [{label, value}]
    gallery: Mapped[list] = mapped_column(JSONType, default=list)
    faqs: Mapped[list] = mapped_column(JSONType, default=list)

    # Left empty until it can be checked against the state RERA register. The
    # site states the absence rather than implying a registration.
    rera_number: Mapped[str | None] = mapped_column(String(80), default=None)
    rera_url: Mapped[str | None] = mapped_column(String(400), default=None)
    brochure_url: Mapped[str | None] = mapped_column(String(600), default=None)
    masterplan_url: Mapped[str | None] = mapped_column(String(600), default=None)
    floor_plans: Mapped[list | None] = mapped_column(JSONType, default=list)  # [{title, url}]

    tags: Mapped[list[Tag]] = relationship(secondary=turnkey_tags, lazy="selectin")

    def __repr__(self) -> str:  # pragma: no cover
        return f"<TurnkeyProject {self.slug}>"


class FloorPlan(UUIDMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin, Base):
    """A licensable drawing set sold through the marketplace."""

    __tablename__ = "floor_plans"
    __table_args__ = (Index("ix_plans_category_area", "category", "built_up_area"),)

    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    code: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200), index=True)

    category: Mapped[str] = mapped_column(String(60), index=True)
    infrastructure: Mapped[str] = mapped_column(String(80), index=True)
    style: Mapped[str] = mapped_column(String(60), index=True)

    built_up_area: Mapped[int] = mapped_column(Integer, index=True)
    carpet_area: Mapped[int] = mapped_column(Integer, default=0)
    dim_w: Mapped[int] = mapped_column(Integer, default=0)
    dim_d: Mapped[int] = mapped_column(Integer, default=0)

    floors: Mapped[int] = mapped_column(Integer, default=1, index=True)
    bedrooms: Mapped[int] = mapped_column(Integer, default=0, index=True)
    bathrooms: Mapped[int] = mapped_column(Integer, default=0)
    facing: Mapped[str] = mapped_column(String(40), default="")

    price: Mapped[float] = mapped_column(Numeric(12, 2), default=0, index=True)
    mrp: Mapped[float] = mapped_column(Numeric(12, 2), default=0)

    rating: Mapped[float] = mapped_column(Numeric(3, 2), default=0, index=True)
    reviews: Mapped[int] = mapped_column(Integer, default=0)
    sales: Mapped[int] = mapped_column(Integer, default=0, index=True)

    author: Mapped[str] = mapped_column(String(160), default="")
    released: Mapped[date | None] = mapped_column(Date, default=None, index=True)

    featured: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    excerpt: Mapped[str] = mapped_column(Text, default="")
    description: Mapped[str] = mapped_column(Text, default="")

    # Index of the one room left legible in a locked preview.
    sample_room: Mapped[int] = mapped_column(Integer, default=0)
    # [{n, a, t}] — drives the geometry engine on the client.
    rooms: Mapped[list] = mapped_column(JSONType, default=list)

    tags: Mapped[list[Tag]] = relationship(secondary=plan_tags, lazy="selectin")
    files: Mapped[list[PlanFile]] = relationship(
        back_populates="plan", cascade="all, delete-orphan", lazy="selectin"
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<FloorPlan {self.code}>"


class PlanFile(UUIDMixin, TimestampMixin, Base):
    """A downloadable artefact of a plan. Never served without an active licence."""

    __tablename__ = "plan_files"
    __table_args__ = (Index("ix_plan_files_plan_format", "plan_id", "file_format", unique=True),)

    plan_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("floor_plans.id", ondelete="CASCADE"), index=True
    )
    file_format: Mapped[str] = mapped_column(String(10), index=True)   # DWG | DXF | PDF | RVT
    media_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("media_assets.id", ondelete="SET NULL"), default=None
    )
    size_label: Mapped[str] = mapped_column(String(20), default="")
    description: Mapped[str] = mapped_column(String(200), default="")

    plan: Mapped[FloorPlan] = relationship(back_populates="files")


class BlogPost(UUIDMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin, Base):
    __tablename__ = "blog_posts"

    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(250), index=True)
    category: Mapped[str] = mapped_column(String(60), index=True)

    published_on: Mapped[date | None] = mapped_column(Date, default=None, index=True)
    read_time: Mapped[int] = mapped_column(Integer, default=5, index=True)

    author: Mapped[str] = mapped_column(String(160), default="")
    author_role: Mapped[str] = mapped_column(String(160), default="")
    author_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)

    featured: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    cover_url: Mapped[str | None] = mapped_column(String(600), default=None)
    excerpt: Mapped[str] = mapped_column(Text, default="")
    body: Mapped[list] = mapped_column(JSONType, default=list)   # [{type, text}]

    view_count: Mapped[int] = mapped_column(Integer, default=0)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<BlogPost {self.slug}>"


class JobOpening(UUIDMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin, Base):
    __tablename__ = "job_openings"

    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(200), index=True)
    department: Mapped[str] = mapped_column(String(80), index=True)
    location: Mapped[str] = mapped_column(String(80), index=True)
    employment_type: Mapped[str] = mapped_column(String(40), index=True)
    experience: Mapped[str] = mapped_column(String(60), default="")
    salary_range: Mapped[str] = mapped_column(String(80), default="")

    posted_on: Mapped[date | None] = mapped_column(Date, default=None, index=True)
    closes_on: Mapped[date | None] = mapped_column(Date, default=None)

    summary: Mapped[str] = mapped_column(Text, default="")
    about: Mapped[str] = mapped_column(Text, default="")
    responsibilities: Mapped[list] = mapped_column(JSONType, default=list)
    requirements: Mapped[list] = mapped_column(JSONType, default=list)
    preferred: Mapped[list] = mapped_column(JSONType, default=list)

    headcount: Mapped[int] = mapped_column(Integer, default=1)
    hiring_manager_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<JobOpening {self.slug}>"


class TeamMember(UUIDMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin, Base):
    __tablename__ = "team_members"

    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160))
    role: Mapped[str] = mapped_column(String(160))
    bio: Mapped[str | None] = mapped_column(Text, default=None)
    photo_url: Mapped[str | None] = mapped_column(String(600), default=None)
    qualifications: Mapped[str | None] = mapped_column(String(300), default=None)
    position: Mapped[int] = mapped_column(Integer, default=0, index=True)
    linkedin_url: Mapped[str | None] = mapped_column(String(400), default=None)


class Credential(UUIDMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin, Base):
    """A registration, certificate or membership the practice can evidence."""

    __tablename__ = "credentials"

    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200))
    category: Mapped[str] = mapped_column(String(60), default="Registration", index=True)
    issuer: Mapped[str] = mapped_column(String(200), default="")
    number: Mapped[str | None] = mapped_column(String(120), default=None)
    issued_on: Mapped[date | None] = mapped_column(Date, default=None)
    valid_until: Mapped[date | None] = mapped_column(Date, default=None, index=True)
    document_url: Mapped[str | None] = mapped_column(String(600), default=None)
    position: Mapped[int] = mapped_column(Integer, default=0, index=True)


class Testimonial(UUIDMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin, Base):
    """A client's words, published only with their permission on record."""

    __tablename__ = "testimonials"

    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160))
    designation: Mapped[str | None] = mapped_column(String(160), default=None)
    organisation: Mapped[str | None] = mapped_column(String(200), default=None)
    quote: Mapped[str] = mapped_column(Text, default="")
    project_slug: Mapped[str | None] = mapped_column(String(180), default=None)
    # Publishing alone does not show a testimonial; this must be ticked too.
    permission_confirmed: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    position: Mapped[int] = mapped_column(Integer, default=0, index=True)


class Milestone(UUIDMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin, Base):
    """One entry in the organisation's timeline."""

    __tablename__ = "milestones"

    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(200))
    year: Mapped[str] = mapped_column(String(20), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    image_url: Mapped[str | None] = mapped_column(String(600), default=None)
    position: Mapped[int] = mapped_column(Integer, default=0, index=True)


class Office(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "offices"

    key: Mapped[str] = mapped_column(String(60), unique=True, index=True)
    city: Mapped[str] = mapped_column(String(80))
    label: Mapped[str] = mapped_column(String(80), default="Studio")
    address: Mapped[str] = mapped_column(String(400))
    phone: Mapped[str] = mapped_column(String(40))
    email: Mapped[str] = mapped_column(String(160))
    hours: Mapped[list] = mapped_column(JSONType, default=list)   # [{day, time, closed}]
    latitude: Mapped[float | None] = mapped_column(Numeric(9, 6), default=None)
    longitude: Mapped[float | None] = mapped_column(Numeric(9, 6), default=None)
    position: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
