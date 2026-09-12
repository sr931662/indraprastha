"""Authentication: sign-in, lockout, refresh rotation and audit."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.errors import AuthenticationError, ConflictError, NotFoundError
from app.core.security import (
    TokenError,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.auth import AuditLog, Permission, RefreshToken, Role, User

# Five attempts then a fifteen-minute lockout: slow enough to make online
# guessing useless, short enough that a real person is not locked out for long.
MAX_FAILED_LOGINS = 5
LOCKOUT_MINUTES = 15


async def get_by_email(session: AsyncSession, email: str) -> User | None:
    result = await session.execute(
        select(User)
        .where(User.email == email.strip().lower(), User.deleted_at.is_(None))
        .options(selectinload(User.roles))
    )
    return result.scalar_one_or_none()


async def authenticate(
    session: AsyncSession,
    email: str,
    password: str,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> User:
    """Verify credentials.

    Every failure returns the same message. Distinguishing "no such account"
    from "wrong password" would turn the login form into an account-enumeration
    oracle.
    """
    generic = "Those credentials are not valid."
    user = await get_by_email(session, email)

    if user is None:
        raise AuthenticationError(generic)
    if user.is_locked:
        raise AuthenticationError(
            "Too many failed attempts. Try again in a few minutes."
        )

    if not verify_password(password, user.hashed_password):
        user.failed_login_count = (user.failed_login_count or 0) + 1
        if user.failed_login_count >= MAX_FAILED_LOGINS:
            user.locked_until = datetime.now(UTC) + timedelta(minutes=LOCKOUT_MINUTES)
            user.failed_login_count = 0
        await session.flush()
        raise AuthenticationError(generic)

    if not user.is_active:
        raise AuthenticationError("This account has been deactivated.")

    user.failed_login_count = 0
    user.locked_until = None
    user.last_login_at = datetime.now(UTC)

    await record_audit(
        session,
        actor=user,
        action="signed_in",
        entity_type="user",
        entity_id=str(user.id),
        summary=f"Signed in from {ip_address or 'unknown address'}",
    )
    await session.flush()
    return user


async def issue_tokens(
    session: AsyncSession,
    user: User,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> dict[str, Any]:
    """Mint an access/refresh pair and persist the refresh token's identity.

    Storing the refresh `jti` is what makes revocation possible: a stolen
    refresh token is useless once its row is marked revoked.
    """
    access = create_access_token(user.id, scopes=sorted(user.permissions))
    refresh = create_refresh_token(user.id)
    payload = decode_token(refresh, "refresh")

    session.add(
        RefreshToken(
            user_id=user.id,
            jti=payload["jti"],
            expires_at=datetime.fromtimestamp(payload["exp"], tz=UTC),
            user_agent=(user_agent or "")[:300] or None,
            ip_address=(ip_address or "")[:64] or None,
        )
    )
    await session.flush()

    return {
        "access_token": access,
        "refresh_token": refresh,
        "token_type": "bearer",
        "expires_in": settings.access_token_ttl_minutes * 60,
    }


async def rotate_refresh(
    session: AsyncSession,
    token: str,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> tuple[User, dict[str, Any]]:
    """Exchange a refresh token for a new pair, invalidating the old one.

    Rotation means a token is single-use; presenting one twice is a signal that
    it leaked, and the second presentation fails.
    """
    try:
        payload = decode_token(token, "refresh")
    except TokenError as exc:
        raise AuthenticationError("That session has expired. Sign in again.") from exc

    result = await session.execute(select(RefreshToken).where(RefreshToken.jti == payload["jti"]))
    stored = result.scalar_one_or_none()

    if stored is None or stored.revoked_at is not None:
        raise AuthenticationError("That session is no longer valid.")

    user = await session.get(User, stored.user_id, options=[selectinload(User.roles)])
    if user is None or not user.is_active:
        raise AuthenticationError("This account is no longer active.")

    stored.revoked_at = datetime.now(UTC)
    tokens = await issue_tokens(session, user, ip_address=ip_address, user_agent=user_agent)
    return user, tokens


async def revoke_all_sessions(session: AsyncSession, user: User) -> int:
    """Sign a user out everywhere — used on sign-out-all and password change."""
    result = await session.execute(
        select(RefreshToken).where(
            RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None)
        )
    )
    tokens = list(result.scalars().all())
    now = datetime.now(UTC)
    for token in tokens:
        token.revoked_at = now
    await session.flush()
    return len(tokens)


async def change_password(
    session: AsyncSession, user: User, current: str, new: str
) -> User:
    if not verify_password(current, user.hashed_password):
        raise AuthenticationError("Your current password is not correct.")
    if current == new:
        raise ConflictError("The new password must be different.")

    user.hashed_password = hash_password(new)
    # A password change invalidates every other session, which is the point of
    # changing it after a suspected compromise.
    await revoke_all_sessions(session, user)
    await record_audit(
        session,
        actor=user,
        action="password_changed",
        entity_type="user",
        entity_id=str(user.id),
    )
    await session.flush()
    return user


# ------------------------------------------------------------- user admin
async def create_user(
    session: AsyncSession,
    *,
    email: str,
    password: str,
    full_name: str,
    role_names: list[str] | None = None,
    actor: User | None = None,
    **fields: Any,
) -> User:
    email = email.strip().lower()
    if await get_by_email(session, email) is not None:
        raise ConflictError(f"An account already exists for {email}.")

    user = User(
        email=email,
        hashed_password=hash_password(password),
        full_name=full_name.strip(),
        **{k: v for k, v in fields.items() if v is not None},
    )
    if role_names:
        user.roles = await roles_by_name(session, role_names)

    session.add(user)
    await session.flush()

    await record_audit(
        session,
        actor=actor,
        action="created",
        entity_type="user",
        entity_id=str(user.id),
        summary=f"Created account {email}",
    )
    return user


async def roles_by_name(session: AsyncSession, names: list[str]) -> list[Role]:
    result = await session.execute(
        select(Role).where(Role.name.in_(names)).options(selectinload(Role.permissions))
    )
    roles = list(result.scalars().unique().all())

    missing = set(names) - {role.name for role in roles}
    if missing:
        raise NotFoundError("Role", ", ".join(sorted(missing)))

    return roles


async def permissions_by_code(session: AsyncSession, codes: list[str]) -> list[Permission]:
    result = await session.execute(select(Permission).where(Permission.code.in_(codes)))
    permissions = list(result.scalars().unique().all())

    missing = set(codes) - {p.code for p in permissions}
    if missing:
        raise NotFoundError("Permission", ", ".join(sorted(missing)))

    return permissions


# ------------------------------------------------------------------- audit
async def record_audit(
    session: AsyncSession,
    *,
    actor: User | None,
    action: str,
    entity_type: str,
    entity_id: str | uuid.UUID,
    summary: str | None = None,
    changes: dict[str, Any] | None = None,
    request_id: str | None = None,
) -> AuditLog:
    entry = AuditLog(
        actor_id=actor.id if actor else None,
        actor_label=actor.email if actor else "system",
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        summary=summary,
        changes=changes or {},
        request_id=request_id,
    )
    session.add(entry)
    return entry


def diff(before: dict[str, Any], after: dict[str, Any]) -> dict[str, Any]:
    """Field-level change record for the audit log.

    Only changed keys are stored — a full before/after snapshot of every row
    would make the audit table larger than the data it describes.
    """
    changed: dict[str, Any] = {}
    for key, new_value in after.items():
        old_value = before.get(key)
        if old_value != new_value:
            changed[key] = {"from": old_value, "to": new_value}
    return changed
