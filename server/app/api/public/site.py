"""Site chrome: settings, menus, pages, redirects and health."""

from __future__ import annotations

from fastapi import APIRouter, Response
from sqlalchemy import select

from app.core.config import settings
from app.core.database import ping
from app.core.deps import DbSession
from app.core.errors import NotFoundError
from app.models.cms import Menu, Page, Redirect, SiteSetting
from app.models.enums import PublishState
from app.schemas.cms import PageOut

router = APIRouter(tags=["site"])


@router.get("/health")
async def health() -> dict:
    database_ok = await ping()
    return {
        "status": "ok" if database_ok else "degraded",
        "version": settings.version,
        "environment": settings.environment,
        "database": "up" if database_ok else "down",
    }


@router.get("/settings")
async def public_settings(session: DbSession) -> dict:
    """Only settings explicitly flagged public.

    The same table holds SMTP credentials and payment keys, so this filters on
    `is_public` rather than serialising everything and trusting the caller.
    """
    result = await session.execute(
        select(SiteSetting).where(SiteSetting.is_public.is_(True)).order_by(SiteSetting.key)
    )
    return {row.key: row.value for row in result.scalars().all()}


@router.get("/menus/{key}")
async def get_menu(session: DbSession, key: str) -> dict:
    result = await session.execute(select(Menu).where(Menu.key == key))
    menu = result.unique().scalar_one_or_none()
    if menu is None:
        raise NotFoundError("Menu", key)

    def branch(parent_id) -> list[dict]:
        return [
            {
                "id": str(item.id),
                "label": item.label,
                "path": item.path,
                "description": item.description,
                "icon": item.icon,
                "children": branch(item.id),
            }
            for item in sorted(menu.items, key=lambda i: i.position)
            if item.is_active and item.parent_id == parent_id
        ]

    return {"key": menu.key, "label": menu.label, "items": branch(None)}


@router.get("/pages/{slug}", response_model=PageOut)
async def get_page(session: DbSession, slug: str) -> PageOut:
    result = await session.execute(
        select(Page).where(
            Page.slug == slug,
            Page.state == PublishState.PUBLISHED,
            Page.deleted_at.is_(None),
        )
    )
    page = result.unique().scalar_one_or_none()
    if page is None:
        raise NotFoundError("Page", slug)
    return PageOut.model_validate(page)


@router.get("/redirects/resolve")
async def resolve_redirect(session: DbSession, path: str, response: Response) -> dict:
    """Look up a moved URL.

    The client asks before rendering its 404, so editorial URL changes do not
    cost link equity. The hit counter is what tells an editor a redirect is
    still earning its keep.
    """
    result = await session.execute(
        select(Redirect).where(Redirect.source_path == path, Redirect.is_active.is_(True))
    )
    redirect = result.scalar_one_or_none()
    if redirect is None:
        response.status_code = 404
        return {"found": False}

    redirect.hit_count = (redirect.hit_count or 0) + 1
    return {
        "found": True,
        "target": redirect.target_path,
        "statusCode": redirect.status_code,
    }
