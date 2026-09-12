"""Marketplace admin schemas: orders, licences, reviews, tiers."""

from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from app.schemas.common import ORMModel


class OrderOut(ORMModel):
    id: uuid.UUID
    number: str
    status: str
    buyer_name: str
    buyer_email: str
    buyer_phone: str | None = None
    subtotal: Decimal
    tax_amount: Decimal
    total: Decimal
    currency: str
    payment_provider: str | None = None
    payment_reference: str | None = None
    paid_at: datetime | None = None
    meta: dict = {}
    created_at: datetime


class LicenceOut(ORMModel):
    id: uuid.UUID
    licence_code: str
    order_id: uuid.UUID | None = None
    plan_id: uuid.UUID
    tier: str
    buyer_name: str
    buyer_email: str
    amount_paid: Decimal
    issued_at: datetime
    expires_at: datetime | None = None
    updates_until: datetime | None = None
    revoked_at: datetime | None = None
    revoked_reason: str | None = None
    download_count: int
    last_downloaded_at: datetime | None = None
    is_active: bool


class RevokeRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=300)


class PaymentWebhook(BaseModel):
    """A payment provider's callback.

    `signature` is verified against the shared secret before this is trusted —
    an unsigned call cannot issue a licence.
    """

    order_number: str = Field(max_length=30)
    provider: str = Field(max_length=40)
    payment_reference: str = Field(max_length=120)
    status: str = Field(max_length=20)
    signature: str = Field(max_length=200)


class ReviewOut(ORMModel):
    id: uuid.UUID
    plan_id: uuid.UUID
    licence_id: uuid.UUID | None = None
    author_name: str
    author_email: str
    rating: int
    title: str | None = None
    body: str | None = None
    is_approved: bool
    moderated_at: datetime | None = None
    created_at: datetime


class ReviewModeration(BaseModel):
    approve: bool


class LicenceTierOut(ORMModel):
    id: uuid.UUID
    key: str
    name: str
    multiplier: Decimal
    blurb: str
    is_popular: bool
    includes: list = []
    excludes: list = []
    position: int
    max_builds: int | None = None
    allows_client_work: bool
    allows_modification: bool
    includes_source_files: bool
    update_months: int


class LicenceTierIn(BaseModel):
    key: str = Field(min_length=2, max_length=30)
    name: str = Field(min_length=2, max_length=80)
    multiplier: Decimal = Field(1, gt=0, le=100)
    blurb: str = Field("", max_length=300)
    is_popular: bool = False
    includes: list[str] = []
    excludes: list[str] = []
    position: int = 0
    max_builds: int | None = Field(1, ge=1)
    allows_client_work: bool = False
    allows_modification: bool = False
    includes_source_files: bool = False
    update_months: int = Field(6, ge=1, le=120)


class PlanFileIn(BaseModel):
    file_format: str = Field(max_length=10)
    media_id: uuid.UUID | None = None
    size_label: str = Field("", max_length=20)
    description: str = Field("", max_length=200)


class PlanFileOut(ORMModel):
    id: uuid.UUID
    plan_id: uuid.UUID
    file_format: str
    media_id: uuid.UUID | None = None
    size_label: str
    description: str


class DownloadGrantOut(ORMModel):
    """The audit trail that makes a leak traceable to a licence."""

    id: uuid.UUID
    licence_id: uuid.UUID
    file_format: str
    expires_at: datetime
    consumed_at: datetime | None = None
    ip_address: str | None = None
    created_at: datetime


class SalesSummary(BaseModel):
    orders_total: int
    orders_paid: int
    revenue: Decimal
    licences_active: int
    licences_revoked: int
    downloads: int
    top_plans: list[dict]
