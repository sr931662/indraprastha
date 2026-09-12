"""Admin authentication, identity and access control."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Response, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.deps import ClientIp, CurrentUser, DbSession, Pagination, UserAgent, require
from app.core.errors import ConflictError, NotFoundError
from app.core.security import hash_password
from app.models.auth import AuditLog, Permission, Role, User
from app.schemas.auth import (
    AuditLogOut,
    LoginRequest,
    MeResponse,
    PasswordChange,
    PermissionOut,
    RefreshRequest,
    RoleCreate,
    RoleOut,
    RoleUpdate,
    TokenPair,
    UserCreate,
    UserOut,
    UserUpdate,
)
from app.services import auth as svc

router = APIRouter(tags=["admin:auth"])


@router.post("/auth/login", response_model=TokenPair)
async def login(
    session: DbSession, payload: LoginRequest, ip: ClientIp, agent: UserAgent
) -> TokenPair:
    user = await svc.authenticate(
        session, payload.email, payload.password, ip_address=ip, user_agent=agent
    )
    tokens = await svc.issue_tokens(session, user, ip_address=ip, user_agent=agent)
    return TokenPair.model_validate(tokens)


@router.post("/auth/refresh", response_model=TokenPair)
async def refresh(
    session: DbSession, payload: RefreshRequest, ip: ClientIp, agent: UserAgent
) -> TokenPair:
    _, tokens = await svc.rotate_refresh(
        session, payload.refresh_token, ip_address=ip, user_agent=agent
    )
    return TokenPair.model_validate(tokens)


@router.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(session: DbSession, user: CurrentUser) -> Response:
    """Revokes every refresh token, so the sign-out is real rather than cosmetic."""
    await svc.revoke_all_sessions(session, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/auth/me", response_model=MeResponse)
async def me(user: CurrentUser) -> MeResponse:
    """Identity plus the flat permission set the console gates its menus on."""
    return MeResponse(
        user=UserOut.model_validate(user),
        permissions=sorted(user.permissions) if not user.is_superuser else ["*"],
    )


@router.post("/auth/password", response_model=UserOut)
async def change_password(
    session: DbSession, user: CurrentUser, payload: PasswordChange
) -> UserOut:
    updated = await svc.change_password(
        session, user, payload.current_password, payload.new_password
    )
    return UserOut.model_validate(updated)


# -------------------------------------------------------------------- users
@router.get("/users", response_model=list[UserOut], dependencies=[require("auth.user.read")])
async def list_users(session: DbSession, page: Pagination, q: str | None = None) -> list[UserOut]:
    query = select(User).where(User.deleted_at.is_(None)).options(selectinload(User.roles))
    if q:
        term = f"%{q.lower()}%"
        query = query.where(User.email.ilike(term) | User.full_name.ilike(term))

    result = await session.execute(
        query.order_by(User.full_name).offset(page.offset).limit(page.page_size)
    )
    return [UserOut.model_validate(row) for row in result.scalars().unique().all()]


@router.post(
    "/users",
    response_model=UserOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("auth.user.write")],
)
async def create_user(session: DbSession, payload: UserCreate, actor: CurrentUser) -> UserOut:
    user = await svc.create_user(
        session,
        email=payload.email,
        password=payload.password,
        full_name=payload.full_name,
        role_names=payload.role_names,
        actor=actor,
        job_title=payload.job_title,
        phone=payload.phone,
        is_active=payload.is_active,
    )
    return UserOut.model_validate(user)


@router.patch(
    "/users/{user_id}", response_model=UserOut, dependencies=[require("auth.user.write")]
)
async def update_user(
    session: DbSession, user_id: uuid.UUID, payload: UserUpdate, actor: CurrentUser
) -> UserOut:
    user = await session.get(User, user_id, options=[selectinload(User.roles)])
    if user is None or user.deleted_at is not None:
        raise NotFoundError("User", user_id)

    before = user.as_dict()
    data = payload.model_dump(exclude_unset=True)
    role_names = data.pop("role_names", None)

    for key, value in data.items():
        setattr(user, key, value)
    if role_names is not None:
        user.roles = await svc.roles_by_name(session, role_names)

    await svc.record_audit(
        session,
        actor=actor,
        action="updated",
        entity_type="user",
        entity_id=str(user.id),
        changes=svc.diff(before, user.as_dict()),
    )
    await session.flush()
    return UserOut.model_validate(user)


@router.delete(
    "/users/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[require("auth.user.write")],
)
async def deactivate_user(
    session: DbSession, user_id: uuid.UUID, actor: CurrentUser
) -> Response:
    """Soft-delete.

    Users are referenced by leads, deals, approvals and audit rows; a hard
    delete would either cascade through the record of who did what or fail on a
    constraint. Deactivating keeps history intact and ends access immediately.
    """
    user = await session.get(User, user_id)
    if user is None:
        raise NotFoundError("User", user_id)
    if user.id == actor.id:
        raise ConflictError("You cannot deactivate your own account.")

    from datetime import UTC, datetime

    user.is_active = False
    user.deleted_at = datetime.now(UTC)
    await svc.revoke_all_sessions(session, user)
    await svc.record_audit(
        session, actor=actor, action="deactivated", entity_type="user", entity_id=str(user.id)
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/users/{user_id}/reset-password",
    dependencies=[require("auth.user.write")],
)
async def reset_password(session: DbSession, user_id: uuid.UUID, actor: CurrentUser) -> dict:
    """Issue a temporary password and end every existing session."""
    from app.core.security import generate_password

    user = await session.get(User, user_id)
    if user is None:
        raise NotFoundError("User", user_id)

    temporary = generate_password()
    user.hashed_password = hash_password(temporary)
    user.failed_login_count = 0
    user.locked_until = None
    await svc.revoke_all_sessions(session, user)
    await svc.record_audit(
        session, actor=actor, action="password_reset", entity_type="user", entity_id=str(user.id)
    )
    await session.flush()

    # Returned once, to the administrator who triggered it, and never stored.
    return {"temporary_password": temporary, "email": user.email}


# -------------------------------------------------------------------- roles
@router.get("/roles", response_model=list[RoleOut], dependencies=[require("auth.role.read")])
async def list_roles(session: DbSession) -> list[RoleOut]:
    result = await session.execute(
        select(Role).order_by(Role.name).options(selectinload(Role.permissions))
    )
    return [RoleOut.model_validate(row) for row in result.scalars().unique().all()]


@router.post(
    "/roles",
    response_model=RoleOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("auth.role.write")],
)
async def create_role(session: DbSession, payload: RoleCreate) -> RoleOut:
    existing = await session.execute(select(Role).where(Role.name == payload.name))
    if existing.scalar_one_or_none() is not None:
        raise ConflictError(f"A role named '{payload.name}' already exists.")

    role = Role(name=payload.name, label=payload.label, description=payload.description)
    if payload.permission_codes:
        role.permissions = await svc.permissions_by_code(session, payload.permission_codes)

    session.add(role)
    await session.flush()
    return RoleOut.model_validate(role)


@router.patch(
    "/roles/{role_id}", response_model=RoleOut, dependencies=[require("auth.role.write")]
)
async def update_role(session: DbSession, role_id: uuid.UUID, payload: RoleUpdate) -> RoleOut:
    role = await session.get(Role, role_id, options=[selectinload(Role.permissions)])
    if role is None:
        raise NotFoundError("Role", role_id)
    if role.is_system and payload.permission_codes is not None:
        raise ConflictError("System roles have a fixed permission set.")

    data = payload.model_dump(exclude_unset=True)
    codes = data.pop("permission_codes", None)
    for key, value in data.items():
        setattr(role, key, value)
    if codes is not None:
        role.permissions = await svc.permissions_by_code(session, codes)

    await session.flush()
    return RoleOut.model_validate(role)


@router.get(
    "/permissions", response_model=list[PermissionOut], dependencies=[require("auth.role.read")]
)
async def list_permissions(session: DbSession) -> list[PermissionOut]:
    result = await session.execute(select(Permission).order_by(Permission.module, Permission.code))
    return [PermissionOut.model_validate(row) for row in result.scalars().all()]


# -------------------------------------------------------------------- audit
@router.get(
    "/audit", response_model=list[AuditLogOut], dependencies=[require("auth.audit.read")]
)
async def list_audit(
    session: DbSession,
    page: Pagination,
    entity_type: str | None = None,
    action: str | None = None,
) -> list[AuditLogOut]:
    query = select(AuditLog)
    if entity_type:
        query = query.where(AuditLog.entity_type == entity_type)
    if action:
        query = query.where(AuditLog.action == action)

    result = await session.execute(
        query.order_by(AuditLog.created_at.desc()).offset(page.offset).limit(page.page_size)
    )
    return [AuditLogOut.model_validate(row) for row in result.scalars().all()]
