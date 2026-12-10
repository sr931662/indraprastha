"""Public serialisers — the wire format of the marketing site.

Every model here has a `from_model` classmethod rather than relying on attribute
mapping, because three things differ between the ORM and the contract:

* the client addresses records by **slug** and calls it `id`;
* several columns are renamed (`cover_url` -> `cover`, `client_name` -> `client`);
* list-valued filters (amenities, flooring, formats) are `Tag` rows in the
  database and flat string arrays on the wire.

`FloorPlanPublic.from_model` is the important one: it is where a locked plan has
its protected content *removed from the payload*, not hidden by the client.
"""

from __future__ import annotations

from collections.abc import Sequence
from datetime import date
from typing import Any, Literal

from pydantic import Field, field_validator

from app.models.catalog import (
    BlogPost,
    Credential,
    FloorPlan,
    JobOpening,
    Milestone,
    Office,
    Project,
    Service,
    TeamMember,
    Testimonial,
    TurnkeyProject,
)
from app.models.commerce import LicenceTierConfig
from app.models.enums import TagKind
from app.schemas.common import CamelModel, TrimmedModel

# Aliased because `BlogCard` has a field literally named `date`; that field's
# default would otherwise shadow the class when Pydantic evaluates the annotation.
DateT = date


def _tags(obj: Any, kind: str) -> list[str]:
    return sorted(tag.name for tag in getattr(obj, "tags", []) if tag.kind == kind)


# ---------------------------------------------------------------- fragments
class Faq(CamelModel):
    q: str
    a: str


class ProcessStep(CamelModel):
    title: str
    desc: str


class ProjectHighlight(CamelModel):
    value: str
    label: str


class ProjectQuote(CamelModel):
    text: str
    cite: str


class SpecRow(CamelModel):
    k: str
    v: str


class ConfigRow(CamelModel):
    config: str
    area: str
    plot: str
    price: str
    availability: str


class LocationAdvantage(CamelModel):
    name: str
    dist: str


class ProgressItem(CamelModel):
    label: str
    value: int


class DocumentLink(CamelModel):
    title: str
    url: str


class BlogBlock(CamelModel):
    type: Literal["p", "h2", "h3"]
    text: str


class PlanDim(CamelModel):
    w: int
    d: int


class PlanRoom(CamelModel):
    """A room as the geometry engine consumes it.

    `n` and `t` are optional because a locked preview ships areas only — the
    silhouette is drawn, the programme is not disclosed.
    """

    n: str | None = None
    a: float
    t: str | None = None


# ----------------------------------------------------------------- services
class ServicePublic(CamelModel):
    id: str
    name: str
    pillar: str
    related: list[str]
    icon: str
    tagline: str
    summary: str
    points: list[str]
    hero: str
    overview: str
    solves: list[str]
    process: list[ProcessStep]
    deliverables: list[str]
    faqs: list[Faq]
    projects: list[str]

    @classmethod
    def from_model(cls, service: Service) -> ServicePublic:
        return cls.model_validate(
            {
                "id": service.slug,
                "name": service.name,
                "pillar": service.pillar,
                "related": service.related or [],
                "icon": service.icon,
                "tagline": service.tagline,
                "summary": service.summary,
                "points": service.points or [],
                "hero": service.hero_url or "",
                "overview": service.overview,
                "solves": service.solves or [],
                "process": service.process or [],
                "deliverables": service.deliverables or [],
                "faqs": service.faqs or [],
                "projects": [p.slug for p in (service.featured_projects or [])],
            }
        )


# ------------------------------------------------------- completed projects
class ProjectCard(CamelModel):
    """Listing payload. Deliberately excludes the case-study narrative."""

    id: str
    name: str
    client: str
    location: str
    city: str
    type: str
    year: int
    area: str
    duration: str
    services_used: list[str]
    featured: bool
    cover: str
    excerpt: str
    status: str
    scope: str
    sectors: list[str]
    sample: bool

    @classmethod
    def from_model(cls, project: Project) -> ProjectCard:
        return cls.model_validate(
            {
                "id": project.slug,
                "name": project.name,
                "client": project.client_name,
                "location": project.location,
                "city": project.city,
                "type": project.type,
                "year": project.year,
                "area": project.area,
                "duration": project.duration,
                "servicesUsed": sorted(s.name for s in (project.services or [])),
                "featured": project.featured,
                "cover": project.cover_url or "",
                "excerpt": project.excerpt,
                "status": project.status,
                "scope": project.scope or "",
                "sectors": project.sectors or [],
                "sample": project.is_sample,
            }
        )


class ProjectPublic(ProjectCard):
    overview: str
    challenge: str
    approach: str
    architecture: str
    engineering: str
    execution: str
    highlights: list[ProjectHighlight]
    gallery: list[str]
    quote: ProjectQuote | None = None
    video: str | None = None
    documents: list[DocumentLink]

    @classmethod
    def from_model(cls, project: Project) -> ProjectPublic:
        card = ProjectCard.from_model(project).model_dump(by_alias=True)
        return cls.model_validate(
            {
                **card,
                "overview": project.overview,
                "challenge": project.challenge,
                "approach": project.approach,
                "architecture": project.architecture,
                "engineering": project.engineering,
                "execution": project.execution,
                "highlights": project.highlights or [],
                "gallery": project.gallery or [],
                "quote": project.quote or None,
                "video": project.video_url,
                "documents": project.documents or [],
            }
        )


# ----------------------------------------------------------------- turn-key
class TurnkeyCard(CamelModel):
    id: str
    name: str
    status: str
    stage: str
    progress: int
    location: str
    city: str
    property_type: str
    configurations: list[str]
    area_range: str
    area_min: int
    price_label: str
    price_value: float
    possession: str
    possession_year: int
    units: int
    units_available: int
    featured: bool
    cover: str
    amenities: list[str]
    excerpt: str
    sample: bool

    @classmethod
    def from_model(cls, tk: TurnkeyProject) -> TurnkeyCard:
        return cls.model_validate(
            {
                "id": tk.slug,
                "name": tk.name,
                "status": tk.status,
                "stage": tk.stage,
                "progress": tk.progress,
                "location": tk.location,
                "city": tk.city,
                "propertyType": tk.property_type,
                "configurations": _tags(tk, TagKind.CONFIGURATION),
                "areaRange": tk.area_range,
                "areaMin": tk.area_min,
                "priceLabel": tk.price_label,
                "priceValue": float(tk.price_value or 0),
                "possession": tk.possession,
                "possessionYear": tk.possession_year,
                "units": tk.units,
                "unitsAvailable": tk.units_available,
                "featured": tk.featured,
                "cover": tk.cover_url or "",
                "amenities": _tags(tk, TagKind.AMENITY),
                "excerpt": tk.excerpt,
                "sample": tk.is_sample,
            }
        )


class TurnkeyPublic(TurnkeyCard):
    overview: str
    architecture: str
    specifications: list[SpecRow]
    config_table: list[ConfigRow]
    location_advantages: list[LocationAdvantage]
    progress_items: list[ProgressItem]
    gallery: list[str]
    faqs: list[Faq]
    rera_number: str | None = None
    rera_url: str | None = None
    brochure: str | None = None
    masterplan: str | None = None
    floor_plans: list[DocumentLink]

    @classmethod
    def from_model(cls, tk: TurnkeyProject) -> TurnkeyPublic:
        card = TurnkeyCard.from_model(tk).model_dump(by_alias=True)
        return cls.model_validate(
            {
                **card,
                "overview": tk.overview,
                "architecture": tk.architecture,
                "specifications": tk.specifications or [],
                "configTable": tk.config_table or [],
                "locationAdvantages": tk.location_advantages or [],
                "progressItems": tk.progress_items or [],
                "gallery": tk.gallery or [],
                "faqs": tk.faqs or [],
                "reraNumber": tk.rera_number,
                "reraUrl": tk.rera_url,
                "brochure": tk.brochure_url,
                "masterplan": tk.masterplan_url,
                "floorPlans": tk.floor_plans or [],
            }
        )


# -------------------------------------------------------------- floor plans
class FloorPlanCard(CamelModel):
    id: str
    code: str
    name: str
    category: str
    infrastructure: str
    style: str
    built_up_area: int
    carpet_area: int
    dim: PlanDim
    floors: int
    bedrooms: int
    bathrooms: int
    facing: str
    flooring: list[str]
    formats: list[str]
    price: float
    mrp: float
    rating: float
    reviews: int
    sales: int
    author: str
    released: DateT | None = None
    compliance: list[str]
    featured: bool
    excerpt: str

    @classmethod
    def from_model(cls, plan: FloorPlan) -> FloorPlanCard:
        return cls.model_validate(
            {
                "id": plan.slug,
                "code": plan.code,
                "name": plan.name,
                "category": plan.category,
                "infrastructure": plan.infrastructure,
                "style": plan.style,
                "builtUpArea": plan.built_up_area,
                "carpetArea": plan.carpet_area,
                "dim": {"w": plan.dim_w, "d": plan.dim_d},
                "floors": plan.floors,
                "bedrooms": plan.bedrooms,
                "bathrooms": plan.bathrooms,
                "facing": plan.facing,
                "flooring": _tags(plan, TagKind.FLOORING),
                "formats": _tags(plan, TagKind.FILE_FORMAT),
                "price": float(plan.price or 0),
                "mrp": float(plan.mrp or 0),
                "rating": float(plan.rating or 0),
                "reviews": plan.reviews,
                "sales": plan.sales,
                "author": plan.author,
                "released": plan.released,
                "compliance": _tags(plan, TagKind.COMPLIANCE),
                "featured": plan.featured,
                "excerpt": plan.excerpt,
            }
        )


class FloorPlanPublic(FloorPlanCard):
    """A plan detail payload, redacted unless the caller holds a licence.

    `locked` is the whole point of the marketplace. When it is true the response
    carries room *areas* — enough to draw the silhouette the buyer is evaluating —
    and nothing else. Room names, types and the written description never leave
    the server, so no amount of client tampering can reveal them.
    """

    description: str
    sample_room: int
    rooms: list[PlanRoom]
    locked: bool
    licence: LicenceSummary | None = None

    @classmethod
    def from_model(
        cls, plan: FloorPlan, *, locked: bool = True, licence: Any = None
    ) -> FloorPlanPublic:
        card = FloorPlanCard.from_model(plan).model_dump(by_alias=True)
        rooms: list[dict[str, Any]] = list(plan.rooms or [])

        if locked:
            sample = plan.sample_room or 0
            # One room stays legible as a sample of the drawing quality; the rest
            # ship as bare areas.
            rooms = [
                room if index == sample else {"a": room.get("a", 0)}
                for index, room in enumerate(rooms)
            ]

        return cls.model_validate(
            {
                **card,
                # The long-form description is part of what is being sold.
                "description": "" if locked else plan.description,
                "sampleRoom": plan.sample_room,
                "rooms": rooms,
                "locked": locked,
                "licence": LicenceSummary.from_model(licence) if licence else None,
            }
        )


class PlanFilePublic(CamelModel):
    format: str
    size_label: str
    description: str


class LicenceTierPublic(CamelModel):
    id: str
    name: str
    mult: float
    blurb: str
    popular: bool = False
    includes: list[str]
    excludes: list[str]

    @classmethod
    def from_model(cls, tier: LicenceTierConfig) -> LicenceTierPublic:
        return cls.model_validate(
            {
                "id": tier.key,
                "name": tier.name,
                "mult": float(tier.multiplier or 1),
                "blurb": tier.blurb,
                "popular": tier.is_popular,
                "includes": tier.includes or [],
                "excludes": tier.excludes or [],
            }
        )


class LicenceSummary(CamelModel):
    """What the buyer gets back, and caches locally.

    `email` is included because the licence code alone does not unlock anything:
    every later request must present the code *and* the address it was issued
    to. Returning it is not a disclosure — it is the buyer's own address, which
    they just sent.
    """

    plan_id: str
    tier: str
    buyer: str
    email: str
    licence_id: str
    purchased_at: Any

    @classmethod
    def from_model(cls, licence: Any) -> LicenceSummary:
        return cls.model_validate(
            {
                "planId": licence.plan.slug if getattr(licence, "plan", None) else "",
                "tier": licence.tier,
                "buyer": licence.buyer_name,
                "email": licence.buyer_email,
                "licenceId": licence.licence_code,
                "purchasedAt": licence.issued_at,
            }
        )


class QuoteResponse(CamelModel):
    plan_id: str
    tier: str
    tier_name: str
    price: float
    mrp: float
    currency: str
    discount_percent: float


class DownloadGrantResponse(CamelModel):
    url: str
    expires_at: str
    expires_in: int
    format: str


# ---------------------------------------------------------------- editorial
class BlogCard(CamelModel):
    id: str
    title: str
    category: str
    date: DateT | None = None
    read_time: int
    author: str
    author_role: str
    featured: bool
    cover: str
    excerpt: str

    @classmethod
    def from_model(cls, post: BlogPost) -> BlogCard:
        return cls.model_validate(
            {
                "id": post.slug,
                "title": post.title,
                "category": post.category,
                "date": post.published_on,
                "readTime": post.read_time,
                "author": post.author,
                "authorRole": post.author_role,
                "featured": post.featured,
                "cover": post.cover_url or "",
                "excerpt": post.excerpt,
            }
        )


class BlogPublic(BlogCard):
    body: list[BlogBlock]

    @classmethod
    def from_model(cls, post: BlogPost) -> BlogPublic:
        card = BlogCard.from_model(post).model_dump(by_alias=True)
        return cls.model_validate({**card, "body": post.body or []})


# ------------------------------------------------------------------ careers
class JobCard(CamelModel):
    id: str
    title: str
    department: str
    location: str
    type: str
    experience: str
    posted: DateT | None = None
    salary: str
    summary: str

    @classmethod
    def from_model(cls, job: JobOpening) -> JobCard:
        return cls.model_validate(
            {
                "id": job.slug,
                "title": job.title,
                "department": job.department,
                "location": job.location,
                "type": job.employment_type,
                "experience": job.experience,
                "posted": job.posted_on,
                "salary": job.salary_range,
                "summary": job.summary,
            }
        )


class JobPublic(JobCard):
    about: str
    responsibilities: list[str]
    requirements: list[str]
    preferred: list[str]

    @classmethod
    def from_model(cls, job: JobOpening) -> JobPublic:
        card = JobCard.from_model(job).model_dump(by_alias=True)
        return cls.model_validate(
            {
                **card,
                "about": job.about,
                "responsibilities": job.responsibilities or [],
                "requirements": job.requirements or [],
                "preferred": job.preferred or [],
            }
        )


# ------------------------------------------------------------------ company
class TeamMemberPublic(CamelModel):
    name: str
    role: str
    img: str
    bio: str = ""
    qualifications: str = ""

    @classmethod
    def from_model(cls, member: TeamMember) -> TeamMemberPublic:
        return cls.model_validate(
            {
                "name": member.name,
                "role": member.role,
                "img": member.photo_url or "",
                "bio": member.bio or "",
                "qualifications": member.qualifications or "",
            }
        )


class CredentialPublic(CamelModel):
    id: str
    name: str
    category: str
    issuer: str
    number: str | None = None
    valid_until: DateT | None = None
    document: str | None = None

    @classmethod
    def from_model(cls, row: Credential) -> CredentialPublic:
        return cls.model_validate(
            {
                "id": row.slug,
                "name": row.name,
                "category": row.category,
                "issuer": row.issuer,
                "number": row.number,
                "validUntil": row.valid_until,
                "document": row.document_url,
            }
        )


class TestimonialPublic(CamelModel):
    id: str
    name: str
    designation: str | None = None
    organisation: str | None = None
    quote: str
    project: str | None = None

    @classmethod
    def from_model(cls, row: Testimonial) -> TestimonialPublic:
        return cls.model_validate(
            {
                "id": row.slug,
                "name": row.name,
                "designation": row.designation,
                "organisation": row.organisation,
                "quote": row.quote,
                "project": row.project_slug,
            }
        )


class MilestonePublic(CamelModel):
    id: str
    year: str
    title: str
    desc: str
    image: str | None = None

    @classmethod
    def from_model(cls, row: Milestone) -> MilestonePublic:
        return cls.model_validate(
            {
                "id": row.slug,
                "year": row.year,
                "title": row.title,
                "desc": row.description,
                "image": row.image_url,
            }
        )


class CompanyPublic(CamelModel):
    team: list[TeamMemberPublic]
    credentials: list[CredentialPublic]
    testimonials: list[TestimonialPublic]
    milestones: list[MilestonePublic]


class OfficeHours(CamelModel):
    day: str
    time: str
    closed: bool = False


class OfficePublic(CamelModel):
    id: str
    city: str
    label: str
    address: str
    phone: str
    email: str
    hours: list[OfficeHours]

    @classmethod
    def from_model(cls, office: Office) -> OfficePublic:
        return cls.model_validate(
            {
                "id": office.key,
                "city": office.city,
                "label": office.label,
                "address": office.address,
                "phone": office.phone,
                "email": office.email,
                "hours": office.hours or [],
            }
        )


# ------------------------------------------------------------------- search
class SearchResult(CamelModel):
    kind: str
    id: str
    title: str
    excerpt: str
    image: str | None = None
    href: str
    score: float


# -------------------------------------------------------------------- forms
class EnquiryPayload(TrimmedModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=200)
    phone: str = Field(min_length=6, max_length=30)
    company: str | None = Field(None, max_length=160)
    enquiry_type: str = Field(max_length=80, alias="enquiryType")
    project_type: str | None = Field(None, max_length=80, alias="projectType")
    budget: str | None = Field(None, max_length=60)
    message: str = Field(min_length=10, max_length=4000)
    project: str | None = Field(None, max_length=180)

    # Journey-specific. Which are required is the form's business: refusing a
    # genuine enquiry because a field was left blank costs a client.
    designation: str | None = Field(None, max_length=120)
    service: str | None = Field(None, max_length=120)
    project_location: str | None = Field(None, max_length=200, alias="projectLocation")
    project_scope: str | None = Field(None, max_length=200, alias="projectScope")
    configuration: str | None = Field(None, max_length=120)
    contact_time: str | None = Field(None, max_length=80, alias="contactTime")
    site_visit: bool = Field(False, alias="siteVisit")

    submission_id: str | None = Field(
        None, pattern=r"^[A-Za-z0-9-]{16,40}$", alias="submissionId"
    )
    # Where they came from: landing path, page, referrer, utm_*.
    origin: dict[str, str] = Field(default_factory=dict)
    # Invisible to people. A value here means a script filled in every field.
    website: str | None = Field(None, max_length=200)

    @field_validator("origin")
    @classmethod
    def _origin(cls, value: dict[str, str]) -> dict[str, str]:
        return {str(k)[:40]: str(v)[:300] for k, v in list(value.items())[:12]}

    model_config = {"populate_by_name": True}

    @field_validator("email")
    @classmethod
    def _email(cls, value: str) -> str:
        if "@" not in value or "." not in value.split("@")[-1]:
            raise ValueError("Enter a valid email address.")
        return value.lower()


class ApplicationPayload(TrimmedModel):
    role: str = Field(max_length=180)
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=200)
    phone: str = Field(min_length=6, max_length=30)
    experience: str = Field(max_length=60)
    portfolio: str | None = Field(None, max_length=400)
    cover: str | None = Field(None, max_length=4000)
    resume_name: str | None = Field(None, max_length=250, alias="resumeName")

    model_config = {"populate_by_name": True}


class CheckoutPayload(TrimmedModel):
    """Note what is *absent*: a price. The server quotes, the client pays."""

    plan_id: str = Field(max_length=180, alias="planId")
    tier: str = Field(max_length=40)
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=200)
    phone: str | None = Field(None, max_length=30)

    model_config = {"populate_by_name": True}


class ReviewPayload(TrimmedModel):
    rating: int = Field(ge=1, le=5)
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=200)
    title: str | None = Field(None, max_length=160)
    body: str | None = Field(None, max_length=2000)


class NewsletterPayload(TrimmedModel):
    email: str = Field(min_length=5, max_length=200)
    name: str | None = Field(None, max_length=120)
    source: str | None = Field(None, max_length=60)


class DownloadRequest(TrimmedModel):
    licence_id: str = Field(max_length=60, alias="licenceId")
    email: str = Field(min_length=5, max_length=200)
    format: str = Field(max_length=10)

    model_config = {"populate_by_name": True}


FloorPlanPublic.model_rebuild()


def cards(models: Sequence[Any], schema: Any) -> list[Any]:
    return [schema.from_model(item) for item in models]
