"""FastAPI dependencies: sessions, identity, and permission gates.

Authorisation is **permission-based, never role-name-based**. Routes declare the
capability they need (`require("crm.lead.write")`) and roles are a mapping from
people to capabilities that an administrator can change without a deploy. A
route that said `if user.role == "manager"` would freeze that mapping in code.
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncGenerator
from typing import Annotated, Any

from fastapi import Depends, Header, Query, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import SessionLocal
from app.core.errors import AuthenticationError, PermissionDeniedError
from app.core.security import TokenError, api_keys_match, decode_token
from app.models.auth import ApiKey, User
from app.schemas.common import PageParams

bearer = HTTPBearer(auto_error=False)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with SessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


DbSession = Annotated[AsyncSession, Depends(get_db)]


async def _user_by_id(session: AsyncSession, user_id: str) -> User | None:
    try:
        parsed = uuid.UUID(user_id)
    except (ValueError, AttributeError):
        return None

    result = await session.execute(
        select(User)
        .where(User.id == parsed, User.deleted_at.is_(None))
        .options(selectinload(User.roles))
    )
    return result.scalar_one_or_none()


async def _user_by_api_key(session: AsyncSession, raw_key: str) -> User | None:
    """API keys are looked up by prefix, then compared in constant time.

    Storing only the hash means a database leak does not hand over working keys;
    the prefix exists so the lookup is still an index hit rather than a scan.
    """
    prefix = raw_key[:16]
    result = await session.execute(
        select(ApiKey)
        .where(ApiKey.prefix == prefix, ApiKey.revoked_at.is_(None))
        .options(selectinload(ApiKey.user).selectinload(User.roles))
    )

    for key in result.scalars().unique().all():
        if api_keys_match(raw_key, key.hashed_key) and key.user and key.user.is_active:
            return key.user

    return None


async def current_user(
    session: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)] = None,
    api_key: Annotated[str | None, Header(alias="X-API-Key")] = None,
) -> User:
    if api_key:
        user = await _user_by_api_key(session, api_key)
        if user is None:
            raise AuthenticationError("Invalid API key.")
        return user

    if credentials is None:
        raise AuthenticationError("Sign in to continue.")

    try:
        payload = decode_token(credentials.credentials, "access")
    except TokenError as exc:
        raise AuthenticationError(str(exc)) from exc

    user = await _user_by_id(session, payload.get("sub", ""))
    if user is None:
        raise AuthenticationError("This account no longer exists.")
    if not user.is_active:
        raise AuthenticationError("This account has been deactivated.")
    if user.is_locked:
        raise AuthenticationError("This account is temporarily locked.")

    return user


CurrentUser = Annotated[User, Depends(current_user)]


async def optional_user(
    session: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)] = None,
) -> User | None:
    """Identity when present, `None` otherwise.

    Public endpoints use this to personalise (showing a visitor the licence they
    already own) without ever requiring a login.
    """
    if credentials is None:
        return None
    try:
        payload = decode_token(credentials.credentials, "access")
    except TokenError:
        return None
    return await _user_by_id(session, payload.get("sub", ""))


OptionalUser = Annotated[User | None, Depends(optional_user)]


def require(*permissions: str) -> Any:
    """Dependency factory gating a route on one or more permission codes.

    All listed permissions are required. A superuser passes everything, and
    `User.has_permission` understands `"crm.*"` and `"*"` wildcards, so a role
    can be granted a whole module without enumerating it.
    """

    async def _guard(user: CurrentUser) -> User:
        missing = [code for code in permissions if not user.has_permission(code)]
        if missing:
            raise PermissionDeniedError(
                f"You need the {', '.join(missing)} permission to do that."
            )
        return user

    return Depends(_guard)


def require_any(*permissions: str) -> Any:
    """Like `require`, but any one of the listed permissions is enough."""

    async def _guard(user: CurrentUser) -> User:
        if not any(user.has_permission(code) for code in permissions):
            raise PermissionDeniedError(
                f"You need one of: {', '.join(permissions)}."
            )
        return user

    return Depends(_guard)


def require_superuser() -> Any:
    async def _guard(user: CurrentUser) -> User:
        if not user.is_superuser:
            raise PermissionDeniedError("This action is restricted to administrators.")
        return user

    return Depends(_guard)


async def page_params(
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100, alias="pageSize")] = 24,
) -> PageParams:
    return PageParams(page=page, page_size=page_size)


Pagination = Annotated[PageParams, Depends(page_params)]


def client_ip(request: Request) -> str | None:
    """Best-effort client address for audit rows.

    `X-Forwarded-For` is only meaningful behind a proxy that sets it; it is
    recorded as evidence, never used to make an access decision.
    """
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    return request.client.host[:64] if request.client else None


ClientIp = Annotated[str | None, Depends(client_ip)]


def user_agent(request: Request) -> str | None:
    return (request.headers.get("user-agent") or "")[:400] or None


UserAgent = Annotated[str | None, Depends(user_agent)]
