"""CMS: publishing workflow, revisions, media library, taxonomy, menus, SEO.

Design note — this is a *typed* CMS, not an EAV one. The catalogue models in
`catalog.py` are the content types; the machinery here (revisions, scheduling,
SEO, media) attaches to any of them through `(entity_type, entity_id)`. That
keeps the public API fast and strongly typed while still giving editors drafts,
version history and rollback.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    false,
)
from sqlalchemy.orm import Mapped, declarative_mixin, mapped_column, relationship

from app.core.database import Base
from app.core.types import GUID, JSONType, SoftDeleteMixin, TimestampMixin, UUIDMixin
from app.models.enums import MediaKind, PublishState


@declarative_mixin
class PublishableMixin:
    """Everything an editor needs to control whether the public site shows a record."""

    state: Mapped[str] = mapped_column(
        String(20), default=PublishState.DRAFT, index=True, nullable=False
    )
    published_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, index=True
    )
    scheduled_for: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, index=True
    )
    unpublish_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    # Demonstration content. Labelled wherever it is shown, and never served in
    # production: a visitor must not be able to mistake it for a real project.
    is_sample: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), index=True, nullable=False
    )

    @property
    def is_public(self) -> bool:
        return self.state == PublishState.PUBLISHED


class ContentRevision(UUIDMixin, TimestampMixin, Base):
    """Immutable snapshot of a record, written on every publish or save.

    `snapshot` holds the full serialised entity, which is what makes one-click
    rollback possible without a per-type diffing scheme.
    """

    __tablename__ = "content_revisions"
    __table_args__ = (
        Index("ix_content_revisions_entity", "entity_type", "entity_id", "version"),
    )

    entity_type: Mapped[str] = mapped_column(String(60), index=True)
    entity_id: Mapped[uuid.UUID] = mapped_column(GUID(), index=True)
    version: Mapped[int] = mapped_column(Integer)
    state: Mapped[str] = mapped_column(String(20), default=PublishState.DRAFT)

    snapshot: Mapped[dict] = mapped_column(JSONType, default=dict)
    change_summary: Mapped[str | None] = mapped_column(String(400), default=None)
    author_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None, index=True)
    author_label: Mapped[str] = mapped_column(String(160), default="system")

    is_current: Mapped[bool] = mapped_column(Boolean, default=False, index=True)


class MediaAsset(UUIDMixin, TimestampMixin, SoftDeleteMixin, Base):
    """Uploaded file. Drawings are private by default — see `is_protected`."""

    __tablename__ = "media_assets"

    filename: Mapped[str] = mapped_column(String(255))
    original_filename: Mapped[str] = mapped_column(String(255))
    kind: Mapped[str] = mapped_column(String(20), default=MediaKind.IMAGE, index=True)
    mime_type: Mapped[str] = mapped_column(String(120))
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    checksum: Mapped[str | None] = mapped_column(String(64), index=True, default=None)

    storage_path: Mapped[str] = mapped_column(String(500))
    public_url: Mapped[str | None] = mapped_column(String(600), default=None)

    width: Mapped[int | None] = mapped_column(Integer, default=None)
    height: Mapped[int | None] = mapped_column(Integer, default=None)

    alt_text: Mapped[str | None] = mapped_column(String(400), default=None)
    caption: Mapped[str | None] = mapped_column(String(400), default=None)
    credit: Mapped[str | None] = mapped_column(String(200), default=None)

    # Protected assets (DWG/DXF/RVT) are never served directly; they require a
    # signed, short-lived grant checked against an active licence.
    is_protected: Mapped[bool] = mapped_column(Boolean, default=False, index=True)

    folder: Mapped[str | None] = mapped_column(String(200), index=True, default=None)
    tags: Mapped[list] = mapped_column(JSONType, default=list)
    uploaded_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)


class Tag(UUIDMixin, TimestampMixin, Base):
    """Controlled vocabulary: amenities, configurations, flooring, formats.

    One table with a `kind` discriminator keeps facet queries to a single
    GROUP BY rather than one table per vocabulary.
    """

    __tablename__ = "tags"
    __table_args__ = (UniqueConstraint("kind", "slug", name="uq_tags_kind_slug"),)

    kind: Mapped[str] = mapped_column(String(30), index=True)
    name: Mapped[str] = mapped_column(String(120))
    slug: Mapped[str] = mapped_column(String(140), index=True)
    icon: Mapped[str | None] = mapped_column(String(40), default=None)
    position: Mapped[int] = mapped_column(Integer, default=0)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Tag {self.kind}:{self.name}>"


class SeoMeta(UUIDMixin, TimestampMixin, Base):
    """Per-entity SEO overrides. Absent rows fall back to the entity's own fields."""

    __tablename__ = "seo_meta"
    __table_args__ = (UniqueConstraint("entity_type", "entity_id", name="uq_seo_entity"),)

    entity_type: Mapped[str] = mapped_column(String(60), index=True)
    entity_id: Mapped[uuid.UUID] = mapped_column(GUID(), index=True)

    title: Mapped[str | None] = mapped_column(String(200), default=None)
    description: Mapped[str | None] = mapped_column(String(400), default=None)
    canonical_url: Mapped[str | None] = mapped_column(String(500), default=None)
    og_image_url: Mapped[str | None] = mapped_column(String(600), default=None)
    no_index: Mapped[bool] = mapped_column(Boolean, default=False)
    structured_data: Mapped[dict] = mapped_column(JSONType, default=dict)


class Redirect(UUIDMixin, TimestampMixin, Base):
    """Editor-managed redirects so renaming a slug never produces a 404."""

    __tablename__ = "redirects"

    source_path: Mapped[str] = mapped_column(String(500), unique=True, index=True)
    target_path: Mapped[str] = mapped_column(String(500))
    status_code: Mapped[int] = mapped_column(Integer, default=301)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    hit_count: Mapped[int] = mapped_column(Integer, default=0)
    note: Mapped[str | None] = mapped_column(String(300), default=None)


class Menu(UUIDMixin, TimestampMixin, Base):
    """Navigation menu, so the header/footer are editable without a deploy."""

    __tablename__ = "menus"

    key: Mapped[str] = mapped_column(String(60), unique=True, index=True)  # primary | footer
    label: Mapped[str] = mapped_column(String(120))

    items: Mapped[list[MenuItem]] = relationship(
        back_populates="menu",
        cascade="all, delete-orphan",
        order_by="MenuItem.position",
        lazy="selectin",
    )


class MenuItem(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "menu_items"

    menu_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("menus.id", ondelete="CASCADE"), index=True
    )
    parent_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("menu_items.id", ondelete="CASCADE"), default=None
    )

    label: Mapped[str] = mapped_column(String(120))
    path: Mapped[str] = mapped_column(String(300))
    description: Mapped[str | None] = mapped_column(String(300), default=None)
    icon: Mapped[str | None] = mapped_column(String(40), default=None)
    position: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    menu: Mapped[Menu] = relationship(back_populates="items")
    children: Mapped[list[MenuItem]] = relationship(
        back_populates="parent", cascade="all, delete-orphan", lazy="selectin"
    )
    parent: Mapped[MenuItem | None] = relationship(back_populates="children", remote_side="MenuItem.id")


class SiteSetting(UUIDMixin, TimestampMixin, Base):
    """Key/value settings an editor can change: contact details, feature flags."""

    __tablename__ = "site_settings"

    key: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    value: Mapped[dict] = mapped_column(JSONType, default=dict)
    group: Mapped[str] = mapped_column(String(60), default="general", index=True)
    label: Mapped[str] = mapped_column(String(160), default="")
    description: Mapped[str | None] = mapped_column(Text, default=None)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False, index=True)


class Page(UUIDMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin, Base):
    """Free-form page built from content blocks — About, Privacy, landing pages."""

    __tablename__ = "pages"

    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(200))
    excerpt: Mapped[str | None] = mapped_column(Text, default=None)
    # Ordered list of {type, props} — the front end maps each type to a component.
    blocks: Mapped[list] = mapped_column(JSONType, default=list)
    template: Mapped[str] = mapped_column(String(60), default="default")
    author_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)
