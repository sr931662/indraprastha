"""Marketplace commerce: orders, licences and audited download grants.

The licence is the entitlement record. The client caches it in localStorage for
UI convenience, but *this* table is the source of truth — every download is
re-checked against it, because localStorage is writable by anyone.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.types import (
    GUID,
    JSONType,
    Money,
    TimestampMixin,
    UUIDMixin,
    as_utc,
    utc_now,
)
from app.models.enums import LicenceTier


class LicenceTierConfig(UUIDMixin, TimestampMixin, Base):
    """Priced tier definition. Editable, so pricing is not a code change."""

    __tablename__ = "licence_tiers"

    key: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(80))
    multiplier: Mapped[Decimal] = mapped_column(Money, default=1)
    blurb: Mapped[str] = mapped_column(String(300), default="")
    is_popular: Mapped[bool] = mapped_column(Boolean, default=False)
    includes: Mapped[list] = mapped_column(JSONType, default=list)
    excludes: Mapped[list] = mapped_column(JSONType, default=list)
    position: Mapped[int] = mapped_column(Integer, default=0)

    # Machine-checkable rights, enforced server-side rather than only described.
    max_builds: Mapped[int | None] = mapped_column(Integer, default=1)
    allows_client_work: Mapped[bool] = mapped_column(Boolean, default=False)
    allows_modification: Mapped[bool] = mapped_column(Boolean, default=False)
    includes_source_files: Mapped[bool] = mapped_column(Boolean, default=False)
    update_months: Mapped[int] = mapped_column(Integer, default=6)


class Order(UUIDMixin, TimestampMixin, Base):
    """A marketplace purchase. Stays `pending` until the provider confirms."""

    __tablename__ = "orders"
    __table_args__ = (Index("ix_orders_email_status", "buyer_email", "status"),)

    number: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)

    buyer_name: Mapped[str] = mapped_column(String(200))
    buyer_email: Mapped[str] = mapped_column(String(200), index=True)
    buyer_phone: Mapped[str | None] = mapped_column(String(40), default=None)
    company_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("companies.id", ondelete="SET NULL"), default=None
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), index=True, default=None
    )

    subtotal: Mapped[Decimal] = mapped_column(Money, default=0)
    tax_amount: Mapped[Decimal] = mapped_column(Money, default=0)
    total: Mapped[Decimal] = mapped_column(Money, default=0)
    currency: Mapped[str] = mapped_column(String(3), default="INR")

    payment_provider: Mapped[str | None] = mapped_column(String(40), default=None)
    payment_reference: Mapped[str | None] = mapped_column(String(120), index=True, default=None)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)

    invoice_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("invoices.id", ondelete="SET NULL"), default=None
    )
    ip_address: Mapped[str | None] = mapped_column(String(64), default=None)
    meta: Mapped[dict] = mapped_column(JSONType, default=dict)

    licences: Mapped[list[Licence]] = relationship(
        back_populates="order", cascade="all, delete-orphan", lazy="selectin"
    )


class Licence(UUIDMixin, TimestampMixin, Base):
    """Entitlement to a plan's files under a given tier."""

    __tablename__ = "licences"
    __table_args__ = (Index("ix_licences_plan_email", "plan_id", "buyer_email"),)

    licence_code: Mapped[str] = mapped_column(String(40), unique=True, index=True)

    order_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("orders.id", ondelete="SET NULL"), index=True, default=None
    )
    plan_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("floor_plans.id", ondelete="RESTRICT"), index=True
    )
    tier: Mapped[str] = mapped_column(String(30), default=LicenceTier.PERSONAL, index=True)

    buyer_name: Mapped[str] = mapped_column(String(200))
    buyer_email: Mapped[str] = mapped_column(String(200), index=True)
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), index=True, default=None
    )

    amount_paid: Mapped[Decimal] = mapped_column(Money, default=0)
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    # Null means perpetual — the licence itself never expires, only support does.
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    updates_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)

    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    revoked_reason: Mapped[str | None] = mapped_column(String(300), default=None)

    download_count: Mapped[int] = mapped_column(Integer, default=0)
    last_downloaded_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None
    )

    order: Mapped[Order | None] = relationship(back_populates="licences")

    @property
    def is_active(self) -> bool:
        if self.revoked_at is not None:
            return False
        if self.expires_at is None:
            return True
        return utc_now() < as_utc(self.expires_at)


class DownloadGrant(UUIDMixin, TimestampMixin, Base):
    """One audited, single-use, short-lived permission to fetch one file.

    Recording every grant is what makes leak tracing possible: if a drawing turns
    up somewhere it should not, these rows say which licence fetched it, when,
    and from where.
    """

    __tablename__ = "download_grants"
    __table_args__ = (Index("ix_grants_licence_created", "licence_id", "created_at"),)

    licence_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("licences.id", ondelete="CASCADE"), index=True
    )
    plan_file_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("plan_files.id", ondelete="SET NULL"), default=None
    )
    file_format: Mapped[str] = mapped_column(String(10))

    token_jti: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)

    ip_address: Mapped[str | None] = mapped_column(String(64), default=None)
    user_agent: Mapped[str | None] = mapped_column(String(400), default=None)

    @property
    def is_usable(self) -> bool:
        if self.consumed_at is not None:
            return False
        return utc_now() < as_utc(self.expires_at)


class PlanReview(UUIDMixin, TimestampMixin, Base):
    """Verified review — only a licence holder may leave one."""

    __tablename__ = "plan_reviews"
    __table_args__ = (Index("ix_reviews_plan_state", "plan_id", "is_approved"),)

    plan_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("floor_plans.id", ondelete="CASCADE"), index=True
    )
    licence_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("licences.id", ondelete="SET NULL"), default=None
    )

    author_name: Mapped[str] = mapped_column(String(160))
    author_email: Mapped[str] = mapped_column(String(200))
    rating: Mapped[int] = mapped_column(Integer, index=True)
    title: Mapped[str | None] = mapped_column(String(200), default=None)
    body: Mapped[str | None] = mapped_column(Text, default=None)

    is_approved: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    moderated_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)
    moderated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
