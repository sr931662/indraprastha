"""Dialect-portable column types and shared model mixins.

Keeping these here is what lets the same models run on SQLite and PostgreSQL.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import CHAR, DateTime, Numeric, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, declarative_mixin, mapped_column
from sqlalchemy.types import JSON, TypeDecorator


class GUID(TypeDecorator):
    """UUID column: native `uuid` on PostgreSQL, 36-char string elsewhere."""

    impl = CHAR
    cache_ok = True

    def load_dialect_impl(self, dialect):  # type: ignore[no-untyped-def]
        if dialect.name == "postgresql":
            return dialect.type_descriptor(PGUUID(as_uuid=True))
        return dialect.type_descriptor(CHAR(36))

    def process_bind_param(self, value, dialect):  # type: ignore[no-untyped-def]
        if value is None:
            return None
        if not isinstance(value, uuid.UUID):
            value = uuid.UUID(str(value))
        return value if dialect.name == "postgresql" else str(value)

    def process_result_value(self, value, _dialect):  # type: ignore[no-untyped-def]
        if value is None:
            return None
        return value if isinstance(value, uuid.UUID) else uuid.UUID(str(value))


class JSONType(TypeDecorator):
    """JSONB on PostgreSQL (indexable), plain JSON elsewhere."""

    impl = JSON
    cache_ok = True

    def load_dialect_impl(self, dialect):  # type: ignore[no-untyped-def]
        if dialect.name == "postgresql":
            return dialect.type_descriptor(JSONB())
        return dialect.type_descriptor(JSON())


# Money is stored as an exact decimal — never a float.
Money = Numeric(14, 2)


def utcnow() -> datetime:
    return datetime.now(UTC)


def new_uuid() -> uuid.UUID:
    return uuid.uuid4()


@declarative_mixin
class UUIDMixin:
    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=new_uuid)


@declarative_mixin
class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


def as_utc(value: datetime | None) -> datetime | None:
    """Normalise a stored timestamp to an aware UTC datetime.

    Every timestamp column is declared `timezone=True` and every value written is
    UTC, but what comes back depends on the driver: PostgreSQL returns an aware
    datetime, SQLite returns a naive one. Comparing the naive value against
    `datetime.now(tz)` silently uses *local* time — which, at UTC+5:30, made every
    five-minute download token read as already expired. Anything that compares a
    stored timestamp to "now" goes through here.
    """
    if value is None:
        return None
    return value if value.tzinfo is not None else value.replace(tzinfo=UTC)


def utc_now() -> datetime:
    return datetime.now(UTC)


@declarative_mixin
class SoftDeleteMixin:
    """Records are archived rather than destroyed — ERP and CRM history matters."""

    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)

    @property
    def is_deleted(self) -> bool:
        return self.deleted_at is not None


@declarative_mixin
class AuthoredMixin:
    """Who touched a record last. Nullable so system/automation writes are allowed."""

    created_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None, index=True)
    updated_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)


@declarative_mixin
class SlugMixin:
    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)


def money(value: Any) -> Decimal:
    """Coerce to Decimal without going through a lossy float."""
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value or 0))
