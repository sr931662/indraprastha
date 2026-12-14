"""CMS schemas.

Content bodies are `dict` rather than a discriminated union of every block type.
The CMS is a generic editor over eight content types; validating their shapes
here would duplicate the ORM and break every time an editor adds a field. The
public serialisers in `schemas/public.py` are where shape is guaranteed.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field

from app.models.enums import MediaKind, PublishState, TagKind
from app.schemas.common import ORMModel


class ContentCreate(BaseModel):
    """Generic create for any publishable type.

    `data` holds the model's own columns; unknown keys are rejected by the
    service layer against the actual mapper, so the CMS never writes a field
    that does not exist.
    """

    data: dict[str, Any]
    publish: bool = False
    change_summary: str | None = Field(None, max_length=400)


class ContentUpdate(BaseModel):
    data: dict[str, Any]
    change_summary: str | None = Field(None, max_length=400)


class ContentOut(BaseModel):
    entity_type: str
    id: uuid.UUID
    slug: str | None = None
    title: str | None = None
    state: str
    version: int
    published_at: datetime | None = None
    scheduled_for: datetime | None = None
    updated_at: datetime | None = None
    data: dict[str, Any]
    # Projects only: each sensitive part, whether the public site shows it, and why not.
    disclosure: list[dict[str, Any]] | None = None
    # Projects only: {score: 0-100, missing: [labels]}.
    completeness: dict[str, Any] | None = None


class ScheduleRequest(BaseModel):
    scheduled_for: datetime


class StateChange(BaseModel):
    state: PublishState


class RevisionOut(ORMModel):
    id: uuid.UUID
    entity_type: str
    entity_id: uuid.UUID
    version: int
    state: str
    change_summary: str | None = None
    author_label: str
    is_current: bool
    created_at: datetime


class RevisionDetail(RevisionOut):
    snapshot: dict[str, Any]


class SeoIn(BaseModel):
    title: str | None = Field(None, max_length=200)
    description: str | None = Field(None, max_length=400)
    canonical_url: str | None = Field(None, max_length=500)
    og_image_url: str | None = Field(None, max_length=600)
    no_index: bool = False
    structured_data: dict = {}


class SeoOut(SeoIn, ORMModel):
    id: uuid.UUID
    entity_type: str
    entity_id: uuid.UUID


class MediaOut(ORMModel):
    id: uuid.UUID
    filename: str
    original_filename: str
    kind: str
    mime_type: str
    size_bytes: int
    public_url: str | None = None
    width: int | None = None
    height: int | None = None
    alt_text: str | None = None
    caption: str | None = None
    credit: str | None = None
    is_protected: bool
    folder: str | None = None
    tags: list = []
    created_at: datetime


class MediaUpdate(BaseModel):
    alt_text: str | None = Field(None, max_length=400)
    caption: str | None = Field(None, max_length=400)
    credit: str | None = Field(None, max_length=200)
    folder: str | None = Field(None, max_length=200)
    tags: list[str] | None = None
    is_protected: bool | None = None
    kind: MediaKind | None = None


class TagOut(ORMModel):
    id: uuid.UUID
    kind: str
    name: str
    slug: str
    icon: str | None = None
    position: int


class TagCreate(BaseModel):
    kind: TagKind
    name: str = Field(min_length=1, max_length=120)
    icon: str | None = Field(None, max_length=40)
    position: int = 0


class RedirectOut(ORMModel):
    id: uuid.UUID
    source_path: str
    target_path: str
    status_code: int
    is_active: bool
    hit_count: int
    note: str | None = None


class RedirectIn(BaseModel):
    source_path: str = Field(min_length=1, max_length=500)
    target_path: str = Field(min_length=1, max_length=500)
    status_code: int = Field(301, ge=300, le=308)
    is_active: bool = True
    note: str | None = Field(None, max_length=300)


class MenuItemOut(ORMModel):
    id: uuid.UUID
    label: str
    path: str
    description: str | None = None
    icon: str | None = None
    position: int
    is_active: bool
    parent_id: uuid.UUID | None = None


class MenuOut(ORMModel):
    id: uuid.UUID
    key: str
    label: str
    items: list[MenuItemOut] = []


class MenuItemIn(BaseModel):
    label: str = Field(min_length=1, max_length=120)
    path: str = Field(min_length=1, max_length=300)
    description: str | None = Field(None, max_length=300)
    icon: str | None = Field(None, max_length=40)
    position: int = 0
    parent_id: uuid.UUID | None = None
    is_active: bool = True


class SettingOut(ORMModel):
    id: uuid.UUID
    key: str
    value: Any
    group: str
    label: str
    description: str | None = None
    is_public: bool


class SettingIn(BaseModel):
    value: Any
    label: str | None = Field(None, max_length=160)
    description: str | None = None
    group: str | None = Field(None, max_length=60)
    is_public: bool | None = None


class PageOut(ORMModel):
    id: uuid.UUID
    slug: str
    title: str
    excerpt: str | None = None
    blocks: list = []
    template: str
    state: str
    version: int
    published_at: datetime | None = None
