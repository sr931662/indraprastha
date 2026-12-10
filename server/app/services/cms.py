"""CMS services: slugs, revisions, publishing workflow and scheduled release."""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime
from typing import Any

from slugify import slugify
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.automation.events import Event, emit
from app.core.errors import BusinessRuleError, ValidationError
from app.core.types import as_utc
from app.models.cms import ContentRevision, PublishableMixin, SeoMeta
from app.models.enums import PublishState

# Only these may be published/scheduled through the generic CMS endpoints.
PUBLISHABLE_TYPES: dict[str, str] = {
    "project": "Project",
    "turnkey": "TurnkeyProject",
    "plan": "FloorPlan",
    "service": "Service",
    "post": "BlogPost",
    "job": "JobOpening",
    "page": "Page",
    "team": "TeamMember",
    "credential": "Credential",
    "testimonial": "Testimonial",
    "milestone": "Milestone",
}


def model_for(entity_type: str):
    """Resolve a public entity name to its model class."""
    from app import models

    name = PUBLISHABLE_TYPES.get(entity_type)
    if not name:
        raise BusinessRuleError(f"'{entity_type}' is not a publishable content type.")
    return getattr(models, name)


async def unique_slug(
    session: AsyncSession, model: Any, value: str, *, exclude_id: uuid.UUID | None = None
) -> str:
    """Slugify and disambiguate with a numeric suffix."""
    base = slugify(value)[:170] or uuid.uuid4().hex[:8]
    candidate = base

    for attempt in range(1, 60):
        query = select(model.id).where(model.slug == candidate)
        if exclude_id is not None:
            query = query.where(model.id != exclude_id)
        existing = await session.execute(query)
        if existing.scalar_one_or_none() is None:
            return candidate
        candidate = f"{base}-{attempt + 1}"

    return f"{base}-{uuid.uuid4().hex[:6]}"


def snapshot_of(entity: Any) -> dict[str, Any]:
    """Serialise an entity for a revision record."""
    from app.automation.events import _jsonable

    data = {
        column.name: getattr(entity, column.name)
        for column in entity.__table__.columns
        if column.name not in {"created_at", "updated_at"}
    }
    return _jsonable(data)


async def record_revision(
    session: AsyncSession,
    entity: Any,
    *,
    entity_type: str,
    author_id: uuid.UUID | None = None,
    author_label: str = "system",
    summary: str | None = None,
) -> ContentRevision:
    """Append an immutable snapshot and mark it current."""
    await session.execute(
        ContentRevision.__table__.update()
        .where(
            ContentRevision.entity_type == entity_type,
            ContentRevision.entity_id == entity.id,
        )
        .values(is_current=False)
    )

    revision = ContentRevision(
        entity_type=entity_type,
        entity_id=entity.id,
        version=getattr(entity, "version", 1),
        state=getattr(entity, "state", PublishState.DRAFT),
        snapshot=snapshot_of(entity),
        change_summary=summary,
        author_id=author_id,
        author_label=author_label,
        is_current=True,
    )
    session.add(revision)
    await session.flush()
    return revision


async def publish(
    session: AsyncSession,
    entity: PublishableMixin,
    *,
    entity_type: str,
    actor_id: uuid.UUID | None = None,
    actor_label: str = "system",
) -> Any:
    """Make a record publicly visible and snapshot the published state."""
    if entity.state == PublishState.PUBLISHED:
        return entity

    entity.state = PublishState.PUBLISHED
    entity.published_at = entity.published_at or datetime.now(UTC)
    entity.scheduled_for = None
    entity.version = (entity.version or 1) + 1

    await record_revision(
        session,
        entity,
        entity_type=entity_type,
        author_id=actor_id,
        author_label=actor_label,
        summary="Published",
    )
    await emit(
        session,
        Event.CONTENT_PUBLISHED,
        entity_type=entity_type,
        entity_id=entity.id,
        payload={
            "slug": getattr(entity, "slug", None),
            "title": getattr(entity, "name", None) or getattr(entity, "title", None),
            "version": entity.version,
        },
        actor_id=actor_id,
    )
    return entity


async def unpublish(
    session: AsyncSession,
    entity: PublishableMixin,
    *,
    entity_type: str,
    actor_id: uuid.UUID | None = None,
) -> Any:
    entity.state = PublishState.ARCHIVED
    entity.version = (entity.version or 1) + 1
    await record_revision(
        session, entity, entity_type=entity_type, author_id=actor_id, summary="Unpublished"
    )
    await emit(
        session,
        Event.CONTENT_UNPUBLISHED,
        entity_type=entity_type,
        entity_id=entity.id,
        payload={"slug": getattr(entity, "slug", None)},
        actor_id=actor_id,
    )
    return entity


async def schedule(
    session: AsyncSession,
    entity: PublishableMixin,
    when: datetime,
    *,
    entity_type: str,
    actor_id: uuid.UUID | None = None,
) -> Any:
    if when <= datetime.now(UTC):
        raise BusinessRuleError("Scheduled publish time must be in the future.")

    entity.state = PublishState.SCHEDULED
    entity.scheduled_for = when
    await session.flush()
    await emit(
        session,
        Event.CONTENT_SCHEDULED,
        entity_type=entity_type,
        entity_id=entity.id,
        payload={"slug": getattr(entity, "slug", None), "scheduled_for": when.isoformat()},
        actor_id=actor_id,
    )
    return entity


async def release_scheduled(session: AsyncSession) -> int:
    """Publish everything whose scheduled time has passed. Called by the worker."""
    now = datetime.now(UTC)
    released = 0

    for entity_type in PUBLISHABLE_TYPES:
        model = model_for(entity_type)
        result = await session.execute(
            select(model).where(
                model.state == PublishState.SCHEDULED,
                model.scheduled_for.is_not(None),
                model.scheduled_for <= now,
            )
        )
        for entity in result.scalars().unique().all():
            await publish(session, entity, entity_type=entity_type, actor_label="scheduler")
            released += 1

    return released


async def rollback(
    session: AsyncSession,
    entity: Any,
    revision: ContentRevision,
    *,
    entity_type: str,
    actor_id: uuid.UUID | None = None,
) -> Any:
    """Restore a previous snapshot.

    Identity, timestamps and version are never restored — rolling back produces a
    *new* version whose content matches an old one, so history stays linear.
    """
    protected = {"id", "created_at", "updated_at", "version"}

    for key, value in (revision.snapshot or {}).items():
        if key in protected or not hasattr(entity, key):
            continue
        column = entity.__table__.columns.get(key)
        if column is None:
            continue
        setattr(entity, key, _coerce(value, column))

    entity.version = (getattr(entity, "version", 1) or 1) + 1
    await record_revision(
        session,
        entity,
        entity_type=entity_type,
        author_id=actor_id,
        summary=f"Rolled back to version {revision.version}",
    )
    return entity


def _coerce(value: Any, column: Any, *, field: str | None = None) -> Any:
    """Turn JSON text back into the Python type its column expects.

    JSON has no date, datetime or UUID type, so both write paths — an admin
    payload and a revision snapshot — deliver those as strings. Handing a
    string to a Date column raises deep inside the flush, far from the request
    that caused it, and the browser sees only a failed cross-origin call.

    `field` marks the API path, where an unparseable value is the client's
    mistake and should come back as a 422 naming the field. A rollback passes
    no field and stays lenient, so one bad value in an old snapshot cannot make
    that whole version unrestorable.
    """
    if value is None:
        return None

    try:
        python_type = column.type.python_type
    except (NotImplementedError, AttributeError):
        # JSON and other structural types have no single Python type.
        return value

    # A cleared date or number input posts "", which means "no value" — not the
    # empty string, which these columns cannot store anyway.
    if value == "" and python_type is not str:
        if column.nullable:
            return None
        if field:
            raise ValidationError(f"{field} is required.")
        return value

    try:
        if python_type is uuid.UUID and isinstance(value, str):
            return uuid.UUID(value)
        if python_type is datetime and isinstance(value, str):
            return as_utc(datetime.fromisoformat(value))
        if python_type is date and isinstance(value, str):
            return date.fromisoformat(value)
        if python_type is bool and isinstance(value, str):
            return value.strip().lower() in {"1", "true", "yes", "on"}
        if python_type in (int, float) and isinstance(value, str):
            return python_type(value.strip())
    except (ValueError, TypeError) as exc:
        if field:
            raise ValidationError(
                f"{field}: {value!r} is not a valid {python_type.__name__}."
            ) from exc
        return value

    return value


async def upsert_seo(
    session: AsyncSession, entity_type: str, entity_id: uuid.UUID, data: dict[str, Any]
) -> SeoMeta:
    result = await session.execute(
        select(SeoMeta).where(SeoMeta.entity_type == entity_type, SeoMeta.entity_id == entity_id)
    )
    meta = result.scalar_one_or_none()

    if meta is None:
        meta = SeoMeta(entity_type=entity_type, entity_id=entity_id)
        session.add(meta)

    for key, value in data.items():
        if hasattr(meta, key):
            setattr(meta, key, value)

    await session.flush()
    return meta


async def revisions_for(
    session: AsyncSession, entity_type: str, entity_id: uuid.UUID, limit: int = 50
) -> list[ContentRevision]:
    result = await session.execute(
        select(ContentRevision)
        .where(ContentRevision.entity_type == entity_type, ContentRevision.entity_id == entity_id)
        .order_by(ContentRevision.created_at.desc())
        .limit(limit)
    )
    return list(result.scalars().all())


# ------------------------------------------------------- generic CRUD
# Columns the CMS may never set directly: identity, audit trail and the
# publishing state machine, which has its own endpoints.
PROTECTED_FIELDS = {
    "id",
    "created_at",
    "updated_at",
    "deleted_at",
    "version",
    "state",
    "published_at",
    "scheduled_for",
}


def writable_columns(model: Any) -> set[str]:
    return {c.name for c in model.__table__.columns} - PROTECTED_FIELDS


def apply_data(entity: Any, data: dict[str, Any], model: Any) -> dict[str, Any]:
    """Assign only real, writable columns.

    Unknown keys are reported rather than silently dropped — a typo in an admin
    payload that quietly does nothing is worse than an error.
    """
    allowed = writable_columns(model)
    unknown = set(data) - allowed - {"slug"}
    if unknown:
        raise BusinessRuleError(
            f"Unknown or read-only field(s): {', '.join(sorted(unknown))}"
        )

    for key, value in data.items():
        if key in allowed:
            setattr(entity, key, _coerce(value, entity.__table__.columns[key], field=key))
    return data


def title_of(entity: Any) -> str | None:
    return getattr(entity, "name", None) or getattr(entity, "title", None)


async def create_entity(
    session: AsyncSession,
    entity_type: str,
    data: dict[str, Any],
    *,
    actor_id: uuid.UUID | None = None,
    actor_label: str = "system",
    summary: str | None = None,
) -> Any:
    model = model_for(entity_type)
    entity = model()

    source = dict(data)
    slug_source = source.pop("slug", None) or title_of_dict(source) or uuid.uuid4().hex[:8]
    apply_data(entity, source, model)
    entity.slug = await unique_slug(session, model, str(slug_source))
    entity.state = PublishState.DRAFT

    session.add(entity)
    await session.flush()

    await record_revision(
        session,
        entity,
        entity_type=entity_type,
        author_id=actor_id,
        author_label=actor_label,
        summary=summary or "Created",
    )
    await emit(
        session,
        Event.CONTENT_CREATED,
        entity_type=entity_type,
        entity_id=entity.id,
        payload={"slug": entity.slug, "title": title_of(entity)},
        actor_id=actor_id,
    )
    return entity


def title_of_dict(data: dict[str, Any]) -> str | None:
    return data.get("name") or data.get("title")


async def update_entity(
    session: AsyncSession,
    entity: Any,
    data: dict[str, Any],
    *,
    entity_type: str,
    actor_id: uuid.UUID | None = None,
    actor_label: str = "system",
    summary: str | None = None,
) -> Any:
    model = type(entity)
    source = dict(data)
    slug = source.pop("slug", None)

    apply_data(entity, source, model)
    if slug:
        entity.slug = await unique_slug(session, model, str(slug), exclude_id=entity.id)

    entity.version = (getattr(entity, "version", 1) or 1) + 1
    await record_revision(
        session,
        entity,
        entity_type=entity_type,
        author_id=actor_id,
        author_label=actor_label,
        summary=summary or "Updated",
    )
    await emit(
        session,
        Event.CONTENT_UPDATED,
        entity_type=entity_type,
        entity_id=entity.id,
        payload={"slug": entity.slug, "title": title_of(entity), "version": entity.version},
        actor_id=actor_id,
    )
    return entity


def serialise(entity: Any, entity_type: str) -> dict[str, Any]:
    """Full row for the CMS editor, including every draft field."""
    return {
        "entity_type": entity_type,
        "id": entity.id,
        "slug": getattr(entity, "slug", None),
        "title": title_of(entity),
        "state": getattr(entity, "state", PublishState.DRAFT),
        "version": getattr(entity, "version", 1),
        "published_at": getattr(entity, "published_at", None),
        "scheduled_for": getattr(entity, "scheduled_for", None),
        "updated_at": getattr(entity, "updated_at", None),
        "data": snapshot_of(entity),
    }


# ------------------------------------------------------- field introspection
# Maps a SQLAlchemy column type to the editor control the admin UI should show.
# Keyed by the type's class name so it works for our own TypeDecorators (GUID,
# JSONType) as well as the built-ins.
_CONTROL_BY_TYPE = {
    "String": "text",
    "Text": "richtext",
    "Integer": "number",
    "BigInteger": "number",
    "Numeric": "number",
    "Float": "number",
    "Boolean": "boolean",
    "Date": "date",
    "DateTime": "datetime",
    "JSONType": "json",
    "JSON": "json",
    "GUID": "id",
}

# Columns whose name tells you more than their type does.
_CONTROL_BY_NAME = {
    "slug": "slug",
    "excerpt": "textarea",
    "summary": "textarea",
    "body": "blocks",
    "description": "textarea",
    "overview": "richtext",
    "cover_url": "image",
    "hero_url": "image",
    "photo_url": "image",
}


def describe(entity_type: str) -> dict[str, Any]:
    """Describe a content type's editable fields for the admin UI.

    The editor is generated from this rather than hand-written per type. Eight
    content types with ~30 columns each would otherwise be eight forms to keep
    in step with the models — and the failure mode is silent: a column added to
    a model simply never appears in the CMS, so editors cannot set it and
    nobody finds out until someone asks why a field is missing.
    """
    model = model_for(entity_type)
    writable = writable_columns(model)

    fields = []
    for column in model.__table__.columns:
        if column.name not in writable:
            continue

        type_name = type(column.type).__name__
        control = _CONTROL_BY_NAME.get(column.name) or _CONTROL_BY_TYPE.get(type_name, "text")

        fields.append(
            {
                "name": column.name,
                "control": control,
                "required": not column.nullable and column.default is None,
                "maxLength": getattr(column.type, "length", None),
                # A foreign key is shown as a reference, not a free-text id.
                "reference": next(
                    (fk.column.table.name for fk in column.foreign_keys), None
                ),
            }
        )

    # Title first, then the rest alphabetically: an editor opening a form wants
    # the field that names the thing at the top, not `area_sqft`.
    lead = [f for f in fields if f["name"] in {"name", "title", "slug"}]
    rest = sorted((f for f in fields if f not in lead), key=lambda f: f["name"])

    return {
        "entityType": entity_type,
        "label": PUBLISHABLE_TYPES[entity_type],
        "fields": lead + rest,
    }


def describe_all() -> list[dict[str, Any]]:
    return [describe(name) for name in PUBLISHABLE_TYPES]
