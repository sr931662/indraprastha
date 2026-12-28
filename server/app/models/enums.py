"""Enumerations shared across the domain.

Stored as short strings rather than native DB enums so that adding a value is a
data change, not a migration that locks a table.
"""

from __future__ import annotations

from enum import StrEnum


# ---------------------------------------------------------------------- CMS
class PublishState(StrEnum):
    DRAFT = "draft"
    IN_REVIEW = "in_review"
    SCHEDULED = "scheduled"
    PUBLISHED = "published"
    ARCHIVED = "archived"


class TagKind(StrEnum):
    AMENITY = "amenity"
    CONFIGURATION = "configuration"
    FLOORING = "flooring"
    FILE_FORMAT = "file_format"
    COMPLIANCE = "compliance"
    BLOG_CATEGORY = "blog_category"


class MediaKind(StrEnum):
    IMAGE = "image"
    DOCUMENT = "document"
    DRAWING = "drawing"
    VIDEO = "video"
    MODEL = "model"


# ------------------------------------------------------------------ catalog
class ProjectType(StrEnum):
    RESIDENTIAL = "Residential"
    COMMERCIAL = "Commercial"
    INSTITUTIONAL = "Institutional"
    INDUSTRIAL = "Industrial"
    RENOVATION = "Renovation"


class ProjectStatus(StrEnum):
    COMPLETED = "completed"
    ONGOING = "ongoing"
    PROPOSED = "proposed"
    CONCEPTUAL = "conceptual"


class ClientAuthorization(StrEnum):
    """Whether the client has agreed to be identified with a project.

    Only GRANTED unlocks the client's name. Anything else — including "we asked
    and are waiting" — keeps it private.
    """

    NONE = "none"
    REQUESTED = "requested"
    GRANTED = "granted"
    DECLINED = "declined"


class TurnkeyStatus(StrEnum):
    COMING_SOON = "coming-soon"
    PLANNING = "planning"
    UNDER_DEVELOPMENT = "under-development"
    READY_TO_SELL = "ready-to-sell"
    SOLD_OUT = "sold-out"


class LicenceTier(StrEnum):
    PERSONAL = "personal"
    COMMERCIAL = "commercial"
    EXTENDED = "extended"


# ---------------------------------------------------------------------- CRM
class LeadSource(StrEnum):
    WEBSITE = "website"
    REFERRAL = "referral"
    CAMPAIGN = "campaign"
    WALK_IN = "walk_in"
    PARTNER = "partner"
    MARKETPLACE = "marketplace"
    OTHER = "other"


class LeadStatus(StrEnum):
    NEW = "new"
    CONTACTED = "contacted"
    QUALIFIED = "qualified"
    UNQUALIFIED = "unqualified"
    CONVERTED = "converted"


class DealStatus(StrEnum):
    OPEN = "open"
    WON = "won"
    LOST = "lost"


class ActivityKind(StrEnum):
    CALL = "call"
    EMAIL = "email"
    MEETING = "meeting"
    SITE_VISIT = "site_visit"
    NOTE = "note"
    TASK = "task"
    SYSTEM = "system"


class EnquiryType(StrEnum):
    # The three journeys the website sends people down.
    SERVICES = "Architecture & Engineering"
    REAL_ESTATE = "Real Estate"
    CORPORATE = "Corporate & Institutional"
    # Narrower types, still used by older links and the marketplace.
    NEW_PROJECT = "New Project"
    ARCHITECTURE = "Architecture"
    CIVIL_ENGINEERING = "Civil Engineering"
    TURNKEY = "Turn-Key Project"
    PROPERTY = "Property Enquiry"
    FLOOR_PLAN = "Floor Plan Licence"
    CAREERS = "Careers"
    PARTNERSHIP = "Partnership"
    GENERAL = "General Enquiry"


# ---------------------------------------------------------------------- ERP
class DocumentStatus(StrEnum):
    DRAFT = "draft"
    SUBMITTED = "submitted"
    APPROVED = "approved"
    REJECTED = "rejected"
    CANCELLED = "cancelled"
    CLOSED = "closed"


class InvoiceStatus(StrEnum):
    DRAFT = "draft"
    ISSUED = "issued"
    PARTIALLY_PAID = "partially_paid"
    PAID = "paid"
    OVERDUE = "overdue"
    VOID = "void"


class InvoiceDirection(StrEnum):
    RECEIVABLE = "receivable"   # we bill a client
    PAYABLE = "payable"         # a vendor bills us


class PaymentMethod(StrEnum):
    BANK_TRANSFER = "bank_transfer"
    CHEQUE = "cheque"
    CASH = "cash"
    UPI = "upi"
    CARD = "card"


class StockMovementKind(StrEnum):
    RECEIPT = "receipt"
    ISSUE = "issue"
    RETURN = "return"
    ADJUSTMENT = "adjustment"
    TRANSFER = "transfer"


class ApplicationStage(StrEnum):
    RECEIVED = "received"
    SCREENING = "screening"
    INTERVIEW = "interview"
    OFFER = "offer"
    HIRED = "hired"
    REJECTED = "rejected"


# --------------------------------------------------------------- automation
class TriggerKind(StrEnum):
    EVENT = "event"
    SCHEDULE = "schedule"
    WEBHOOK = "webhook"
    MANUAL = "manual"


class ActionKind(StrEnum):
    SEND_EMAIL = "send_email"
    CREATE_TASK = "create_task"
    CREATE_ACTIVITY = "create_activity"
    UPDATE_FIELD = "update_field"
    ASSIGN_OWNER = "assign_owner"
    MOVE_DEAL_STAGE = "move_deal_stage"
    CREATE_LEAD = "create_lead"
    HTTP_WEBHOOK = "http_webhook"
    NOTIFY_USER = "notify_user"
    WAIT = "wait"


class RunStatus(StrEnum):
    PENDING = "pending"
    RUNNING = "running"
    WAITING = "waiting"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    CANCELLED = "cancelled"


class ConditionOperator(StrEnum):
    EQ = "eq"
    NEQ = "neq"
    GT = "gt"
    GTE = "gte"
    LT = "lt"
    LTE = "lte"
    IN = "in"
    NOT_IN = "not_in"
    CONTAINS = "contains"
    IS_SET = "is_set"
    IS_EMPTY = "is_empty"
