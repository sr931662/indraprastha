"""CMS console: content CRUD, publishing workflow, revisions, media, settings.

One generic router serves all eight publishable types. The alternative — eight
near-identical routers — drifts: a field gets revision-tracked on projects but
not on posts, and nobody notices until a rollback loses data.
"""

from __future__ import annotations

import hashlib
import uuid
from datetime import UTC, datetime
from pathlib import Path

from fastapi import APIRouter, File, Form, Response, UploadFile, status
from sqlalchemy import select

from app.core.config import settings
from app.core.deps import CurrentUser, DbSession, Pagination, require
from app.core.errors import BusinessRuleError, NotFoundError
from app.models.cms import ContentRevision, MediaAsset, Menu, MenuItem, Redirect, SiteSetting, Tag
from app.models.enums import MediaKind, PublishState
from app.schemas.cms import (
    ContentCreate,
    ContentOut,
    ContentUpdate,
    MediaOut,
    MediaUpdate,
    MenuItemIn,
    MenuOut,
    RedirectIn,
    RedirectOut,
    RevisionDetail,
    RevisionOut,
    ScheduleRequest,
    SeoIn,
    SeoOut,
    SettingIn,
    SettingOut,
    TagCreate,
    TagOut,
)
from app.services import cms as svc
from app.services.auth import record_audit
from app.services.media_privacy import strip_metadata

router = APIRouter(tags=["admin:cms"])

# Upload allowlist. Deciding by extension alone lets an attacker name a script
# `.jpg`; deciding by declared MIME alone lets them lie. Both must agree.
ALLOWED_UPLOADS: dict[str, set[str]] = {
    "image/jpeg": {".jpg", ".jpeg"},
    "image/png": {".png"},
    "image/webp": {".webp"},
    "image/avif": {".avif"},
    "image/svg+xml": {".svg"},
    "application/pdf": {".pdf"},
    "application/acad": {".dwg"},
    "image/vnd.dwg": {".dwg"},
    "application/dxf": {".dxf"},
    "application/octet-stream": {".dwg", ".dxf", ".rvt", ".glb"},
    "model/gltf-binary": {".glb"},
}

MIME_TO_KIND = {
    "image/jpeg": MediaKind.IMAGE,
    "image/png": MediaKind.IMAGE,
    "image/webp": MediaKind.IMAGE,
    "image/avif": MediaKind.IMAGE,
    "image/svg+xml": MediaKind.IMAGE,
    "application/pdf": MediaKind.DOCUMENT,
    "model/gltf-binary": MediaKind.MODEL,
}


async def _load(session: DbSession, entity_type: str, entity_id: uuid.UUID):
    model = svc.model_for(entity_type)
    entity = await session.get(model, entity_id)
    if entity is None or getattr(entity, "deleted_at", None) is not None:
        raise NotFoundError(entity_type, entity_id)
    return entity


async def _out(session: DbSession, entity, entity_type: str) -> ContentOut:
    """Serialise after a refresh.

    `updated_at` carries a server-side `onupdate`, so once a flush has issued an
    UPDATE the loaded value is stale and SQLAlchemy marks it expired. Reading it
    would then emit a lazy SELECT from synchronous code — the one place async
    SQLAlchemy cannot follow. Refreshing explicitly keeps that read awaited.
    """
    await session.flush()
    await session.refresh(entity)
    return ContentOut.model_validate(svc.serialise(entity, entity_type))


# ------------------------------------------------------------------ schema
@router.get("/content-types", dependencies=[require("cms.read")])
async def content_types() -> list[dict]:
    """Every editable content type and its fields.

    The admin editor is generated from this. Hand-writing eight forms would
    mean eight things to keep in step with the models, and the failure is
    silent: a new column simply never shows up in the CMS.
    """
    return svc.describe_all()


@router.get("/content-types/{entity_type}", dependencies=[require("cms.read")])
async def content_type(entity_type: str) -> dict:
    return svc.describe(entity_type)


# ------------------------------------------------------------------ content
@router.get("/content/{entity_type}", dependencies=[require("cms.read")])
async def list_content(
    session: DbSession,
    entity_type: str,
    page: Pagination,
    state: PublishState | None = None,
    q: str | None = None,
) -> list[ContentOut]:
    """Unlike the public endpoints, this returns drafts — that is the point."""
    model = svc.model_for(entity_type)
    query = select(model).where(model.deleted_at.is_(None))

    if state:
        query = query.where(model.state == state)
    if q:
        column = getattr(model, "name", None) or model.title
        query = query.where(column.ilike(f"%{q}%"))

    result = await session.execute(
        query.order_by(model.updated_at.desc()).offset(page.offset).limit(page.page_size)
    )
    return [
        ContentOut.model_validate(svc.serialise(row, entity_type))
        for row in result.scalars().unique().all()
    ]


@router.post(
    "/content/{entity_type}",
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("cms.write")],
)
async def create_content(
    session: DbSession, entity_type: str, payload: ContentCreate, actor: CurrentUser
) -> ContentOut:
    entity = await svc.create_entity(
        session,
        entity_type,
        payload.data,
        actor_id=actor.id,
        actor_label=actor.email,
        summary=payload.change_summary,
    )
    if payload.publish:
        await svc.publish(
            session, entity, entity_type=entity_type, actor_id=actor.id, actor_label=actor.email
        )

    await record_audit(
        session,
        actor=actor,
        action="created",
        entity_type=entity_type,
        entity_id=entity.id,
        summary=svc.title_of(entity),
    )
    return await _out(session, entity, entity_type)


@router.get("/content/{entity_type}/{entity_id}", dependencies=[require("cms.read")])
async def get_content(session: DbSession, entity_type: str, entity_id: uuid.UUID) -> ContentOut:
    entity = await _load(session, entity_type, entity_id)
    return await _out(session, entity, entity_type)


@router.patch("/content/{entity_type}/{entity_id}", dependencies=[require("cms.write")])
async def update_content(
    session: DbSession,
    entity_type: str,
    entity_id: uuid.UUID,
    payload: ContentUpdate,
    actor: CurrentUser,
) -> ContentOut:
    entity = await _load(session, entity_type, entity_id)
    before = entity.as_dict()

    await svc.update_entity(
        session,
        entity,
        payload.data,
        entity_type=entity_type,
        actor_id=actor.id,
        actor_label=actor.email,
        summary=payload.change_summary,
    )
    # Refresh before diffing: `updated_at` is expired by the UPDATE the flush
    # issued, and reading an expired column outside an await is what produces a
    # MissingGreenlet rather than a value.
    await session.flush()
    await session.refresh(entity)

    await record_audit(
        session,
        actor=actor,
        action="updated",
        entity_type=entity_type,
        entity_id=entity.id,
        changes={
            key: {"from": str(before.get(key))[:200], "to": str(value)[:200]}
            for key, value in entity.as_dict().items()
            if before.get(key) != value and key not in {"updated_at", "version"}
        },
    )
    return ContentOut.model_validate(svc.serialise(entity, entity_type))


@router.post("/content/{entity_type}/{entity_id}/publish", dependencies=[require("cms.publish")])
async def publish_content(
    session: DbSession, entity_type: str, entity_id: uuid.UUID, actor: CurrentUser
) -> ContentOut:
    entity = await _load(session, entity_type, entity_id)
    await svc.publish(
        session, entity, entity_type=entity_type, actor_id=actor.id, actor_label=actor.email
    )
    return await _out(session, entity, entity_type)


@router.post("/content/{entity_type}/{entity_id}/unpublish", dependencies=[require("cms.publish")])
async def unpublish_content(
    session: DbSession, entity_type: str, entity_id: uuid.UUID, actor: CurrentUser
) -> ContentOut:
    entity = await _load(session, entity_type, entity_id)
    await svc.unpublish(session, entity, entity_type=entity_type, actor_id=actor.id)
    return await _out(session, entity, entity_type)


@router.post("/content/{entity_type}/{entity_id}/schedule", dependencies=[require("cms.publish")])
async def schedule_content(
    session: DbSession,
    entity_type: str,
    entity_id: uuid.UUID,
    payload: ScheduleRequest,
    actor: CurrentUser,
) -> ContentOut:
    entity = await _load(session, entity_type, entity_id)
    await svc.schedule(
        session, entity, payload.scheduled_for, entity_type=entity_type, actor_id=actor.id
    )
    return await _out(session, entity, entity_type)


@router.delete(
    "/content/{entity_type}/{entity_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[require("cms.delete")],
)
async def delete_content(
    session: DbSession, entity_type: str, entity_id: uuid.UUID, actor: CurrentUser
) -> Response:
    """Soft-delete, so a mistaken deletion is recoverable and revisions survive."""
    entity = await _load(session, entity_type, entity_id)
    entity.deleted_at = datetime.now(UTC)
    entity.state = PublishState.ARCHIVED
    await record_audit(
        session, actor=actor, action="deleted", entity_type=entity_type, entity_id=entity.id
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- revisions
@router.get(
    "/content/{entity_type}/{entity_id}/revisions",
    response_model=list[RevisionOut],
    dependencies=[require("cms.read")],
)
async def list_revisions(
    session: DbSession, entity_type: str, entity_id: uuid.UUID
) -> list[RevisionOut]:
    rows = await svc.revisions_for(session, entity_type, entity_id)
    return [RevisionOut.model_validate(row) for row in rows]


@router.get(
    "/revisions/{revision_id}",
    response_model=RevisionDetail,
    dependencies=[require("cms.read")],
)
async def get_revision(session: DbSession, revision_id: uuid.UUID) -> RevisionDetail:
    revision = await session.get(ContentRevision, revision_id)
    if revision is None:
        raise NotFoundError("Revision", revision_id)
    return RevisionDetail.model_validate(revision)


@router.post("/revisions/{revision_id}/rollback", dependencies=[require("cms.write")])
async def rollback(session: DbSession, revision_id: uuid.UUID, actor: CurrentUser) -> ContentOut:
    """Restore an old snapshot as a *new* version, keeping history linear."""
    revision = await session.get(ContentRevision, revision_id)
    if revision is None:
        raise NotFoundError("Revision", revision_id)

    entity = await _load(session, revision.entity_type, revision.entity_id)
    await svc.rollback(
        session, entity, revision, entity_type=revision.entity_type, actor_id=actor.id
    )
    await record_audit(
        session,
        actor=actor,
        action="rolled_back",
        entity_type=revision.entity_type,
        entity_id=entity.id,
        summary=f"Restored version {revision.version}",
    )
    return await _out(session, entity, revision.entity_type)


# --------------------------------------------------------------------- SEO
@router.put(
    "/seo/{entity_type}/{entity_id}", response_model=SeoOut, dependencies=[require("cms.write")]
)
async def set_seo(
    session: DbSession, entity_type: str, entity_id: uuid.UUID, payload: SeoIn
) -> SeoOut:
    meta = await svc.upsert_seo(session, entity_type, entity_id, payload.model_dump())
    return SeoOut.model_validate(meta)


# ------------------------------------------------------------------- media
@router.get("/media", response_model=list[MediaOut], dependencies=[require("cms.read")])
async def list_media(
    session: DbSession,
    page: Pagination,
    kind: MediaKind | None = None,
    folder: str | None = None,
) -> list[MediaOut]:
    query = select(MediaAsset).where(MediaAsset.deleted_at.is_(None))
    if kind:
        query = query.where(MediaAsset.kind == kind)
    if folder:
        query = query.where(MediaAsset.folder == folder)

    result = await session.execute(
        query.order_by(MediaAsset.created_at.desc()).offset(page.offset).limit(page.page_size)
    )
    return [MediaOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/media",
    response_model=MediaOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("cms.media.write")],
)
async def upload_media(
    session: DbSession,
    actor: CurrentUser,
    file: UploadFile = File(...),
    folder: str | None = Form(None),
    alt_text: str | None = Form(None),
    is_protected: bool = Form(False),
) -> MediaOut:
    """Store an upload under the media root.

    Three things are enforced: size, a type allowlist where extension and MIME
    must agree, and a generated filename. The original name is kept for display
    but never used as a path — that is how a traversal or an executable upload
    gets in.
    """
    raw = await file.read()
    if len(raw) > settings.max_upload_mb * 1024 * 1024:
        raise BusinessRuleError(f"Files must be {settings.max_upload_mb} MB or smaller.")

    mime = (file.content_type or "application/octet-stream").lower()
    suffix = Path(file.filename or "").suffix.lower()
    if mime not in ALLOWED_UPLOADS or suffix not in ALLOWED_UPLOADS[mime]:
        raise BusinessRuleError(
            f"'{suffix or file.filename}' ({mime}) is not an accepted file type."
        )

    # Browsers label a .glb inconsistently; trust the bytes, not the label.
    if suffix == ".glb":
        if raw[:4] != b"glTF":
            raise BusinessRuleError("That file is not a binary glTF (.glb) model.")
        mime = "model/gltf-binary"

    # GPS coordinates and camera details come off before anything is stored:
    # a photo of a private home must not carry its address in its metadata.
    raw = strip_metadata(raw, mime)

    checksum = hashlib.sha256(raw).hexdigest()
    existing = await session.execute(
        select(MediaAsset).where(MediaAsset.checksum == checksum, MediaAsset.deleted_at.is_(None))
    )
    duplicate = existing.scalars().first()
    if duplicate is not None:
        return MediaOut.model_validate(duplicate)

    stored_name = f"{uuid.uuid4().hex}{suffix}"
    # Protected artefacts live outside the statically served tree, so they can
    # only ever be reached through a download grant.
    subdir = "protected" if is_protected else "public"
    target_dir = settings.media_root / subdir
    target_dir.mkdir(parents=True, exist_ok=True)
    (target_dir / stored_name).write_bytes(raw)

    asset = MediaAsset(
        filename=stored_name,
        original_filename=file.filename or stored_name,
        kind=MIME_TO_KIND.get(mime, MediaKind.DRAWING),
        mime_type=mime,
        size_bytes=len(raw),
        checksum=checksum,
        storage_path=f"{subdir}/{stored_name}",
        public_url=None if is_protected else f"{settings.media_url}/{subdir}/{stored_name}",
        alt_text=alt_text,
        folder=folder,
        is_protected=is_protected,
        uploaded_by_id=actor.id,
    )
    session.add(asset)
    await session.flush()
    return MediaOut.model_validate(asset)


@router.patch(
    "/media/{media_id}", response_model=MediaOut, dependencies=[require("cms.media.write")]
)
async def update_media(session: DbSession, media_id: uuid.UUID, payload: MediaUpdate) -> MediaOut:
    asset = await session.get(MediaAsset, media_id)
    if asset is None or asset.deleted_at is not None:
        raise NotFoundError("Media asset", media_id)

    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(asset, key, value)
    await session.flush()
    return MediaOut.model_validate(asset)


@router.delete(
    "/media/{media_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[require("cms.media.write")],
)
async def delete_media(session: DbSession, media_id: uuid.UUID, actor: CurrentUser) -> Response:
    asset = await session.get(MediaAsset, media_id)
    if asset is None:
        raise NotFoundError("Media asset", media_id)

    # The row is soft-deleted and the bytes are left in place: content may still
    # reference this asset, and an unreferenced file is a cleanup job's problem,
    # not a delete handler's.
    asset.deleted_at = datetime.now(UTC)
    await record_audit(
        session, actor=actor, action="deleted", entity_type="media", entity_id=asset.id
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --------------------------------------------------------------------- tags
@router.get("/tags", response_model=list[TagOut], dependencies=[require("cms.read")])
async def list_tags(session: DbSession, kind: str | None = None) -> list[TagOut]:
    query = select(Tag)
    if kind:
        query = query.where(Tag.kind == kind)
    result = await session.execute(query.order_by(Tag.kind, Tag.position, Tag.name))
    return [TagOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/tags",
    response_model=TagOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("cms.write")],
)
async def create_tag(session: DbSession, payload: TagCreate) -> TagOut:
    from slugify import slugify

    tag = Tag(
        kind=payload.kind,
        name=payload.name,
        slug=slugify(payload.name),
        icon=payload.icon,
        position=payload.position,
    )
    session.add(tag)
    await session.flush()
    return TagOut.model_validate(tag)


# ---------------------------------------------------------------- redirects
@router.get("/redirects", response_model=list[RedirectOut], dependencies=[require("cms.read")])
async def list_redirects(session: DbSession) -> list[RedirectOut]:
    result = await session.execute(select(Redirect).order_by(Redirect.source_path))
    return [RedirectOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/redirects",
    response_model=RedirectOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("cms.write")],
)
async def create_redirect(session: DbSession, payload: RedirectIn) -> RedirectOut:
    if payload.source_path == payload.target_path:
        raise BusinessRuleError("A redirect cannot point at itself.")

    redirect = Redirect(**payload.model_dump())
    session.add(redirect)
    await session.flush()
    return RedirectOut.model_validate(redirect)


@router.delete(
    "/redirects/{redirect_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[require("cms.write")],
)
async def delete_redirect(session: DbSession, redirect_id: uuid.UUID) -> Response:
    redirect = await session.get(Redirect, redirect_id)
    if redirect is None:
        raise NotFoundError("Redirect", redirect_id)
    await session.delete(redirect)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# -------------------------------------------------------------------- menus
@router.get("/menus", response_model=list[MenuOut], dependencies=[require("cms.read")])
async def list_menus(session: DbSession) -> list[MenuOut]:
    result = await session.execute(select(Menu).order_by(Menu.key))
    return [MenuOut.model_validate(row) for row in result.scalars().unique().all()]


@router.post(
    "/menus/{menu_id}/items",
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("cms.write")],
)
async def add_menu_item(session: DbSession, menu_id: uuid.UUID, payload: MenuItemIn) -> dict:
    menu = await session.get(Menu, menu_id)
    if menu is None:
        raise NotFoundError("Menu", menu_id)

    item = MenuItem(menu_id=menu.id, **payload.model_dump())
    session.add(item)
    await session.flush()
    return {"id": str(item.id)}


@router.delete(
    "/menu-items/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[require("cms.write")],
)
async def delete_menu_item(session: DbSession, item_id: uuid.UUID) -> Response:
    item = await session.get(MenuItem, item_id)
    if item is None:
        raise NotFoundError("Menu item", item_id)
    await session.delete(item)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ----------------------------------------------------------------- settings
@router.get("/settings", response_model=list[SettingOut], dependencies=[require("cms.read")])
async def list_settings(session: DbSession, group: str | None = None) -> list[SettingOut]:
    query = select(SiteSetting)
    if group:
        query = query.where(SiteSetting.group == group)
    result = await session.execute(query.order_by(SiteSetting.group, SiteSetting.key))
    return [SettingOut.model_validate(row) for row in result.scalars().all()]


@router.put(
    "/settings/{key}", response_model=SettingOut, dependencies=[require("cms.settings.write")]
)
async def set_setting(
    session: DbSession, key: str, payload: SettingIn, actor: CurrentUser
) -> SettingOut:
    result = await session.execute(select(SiteSetting).where(SiteSetting.key == key))
    setting = result.scalar_one_or_none()

    if setting is None:
        setting = SiteSetting(key=key, value=payload.value)
        session.add(setting)

    before = setting.value
    for field, value in payload.model_dump(exclude_unset=True).items():
        if value is not None or field == "value":
            setattr(setting, field, value)

    await record_audit(
        session,
        actor=actor,
        action="updated",
        entity_type="setting",
        entity_id=key,
        changes={"value": {"from": before, "to": setting.value}},
    )
    await session.flush()
    return SettingOut.model_validate(setting)
