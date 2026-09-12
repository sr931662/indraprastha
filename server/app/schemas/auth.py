"""Authentication and identity schemas."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, EmailStr, Field

from app.schemas.common import ORMModel


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=200)
    remember: bool = False


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


class RefreshRequest(BaseModel):
    refresh_token: str


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=8, max_length=200)
    new_password: str = Field(min_length=10, max_length=200)


class PermissionOut(ORMModel):
    id: uuid.UUID
    code: str
    label: str
    module: str


class RoleOut(ORMModel):
    id: uuid.UUID
    name: str
    label: str
    description: str | None = None
    is_system: bool
    permissions: list[PermissionOut] = []


class RoleCreate(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    label: str = Field(min_length=2, max_length=120)
    description: str | None = Field(None, max_length=400)
    permission_codes: list[str] = []


class RoleUpdate(BaseModel):
    label: str | None = Field(None, max_length=120)
    description: str | None = Field(None, max_length=400)
    permission_codes: list[str] | None = None


class UserOut(ORMModel):
    id: uuid.UUID
    email: str
    full_name: str
    job_title: str | None = None
    phone: str | None = None
    avatar_url: str | None = None
    is_active: bool
    is_superuser: bool
    last_login_at: datetime | None = None
    roles: list[RoleOut] = []


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=10, max_length=200)
    full_name: str = Field(min_length=2, max_length=160)
    job_title: str | None = Field(None, max_length=120)
    phone: str | None = Field(None, max_length=40)
    role_names: list[str] = []
    is_active: bool = True


class UserUpdate(BaseModel):
    full_name: str | None = Field(None, max_length=160)
    job_title: str | None = Field(None, max_length=120)
    phone: str | None = Field(None, max_length=40)
    avatar_url: str | None = Field(None, max_length=500)
    is_active: bool | None = None
    role_names: list[str] | None = None


class MeResponse(BaseModel):
    """Identity plus the flat permission set the admin UI gates menus on."""

    user: UserOut
    permissions: list[str]


class AuditLogOut(ORMModel):
    id: uuid.UUID
    actor_label: str
    action: str
    entity_type: str
    entity_id: str
    summary: str | None = None
    changes: dict = {}
    created_at: datetime
