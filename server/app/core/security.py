"""Password hashing, JWT issuance/verification and signed download tokens."""

from __future__ import annotations

import hmac
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any, Literal

import bcrypt
import jwt
from jwt.exceptions import InvalidTokenError

from app.core.config import settings

TokenType = Literal["access", "refresh", "download"]

# bcrypt silently truncates at 72 bytes; refuse rather than accept a weaker hash.
MAX_PASSWORD_BYTES = 72


class TokenError(Exception):
    """Raised when a token is malformed, expired or of the wrong type."""


# ---------------------------------------------------------------- passwords
def hash_password(password: str) -> str:
    raw = password.encode("utf-8")
    if len(raw) > MAX_PASSWORD_BYTES:
        raise ValueError("Password must be at most 72 bytes.")
    return bcrypt.hashpw(raw, bcrypt.gensalt(rounds=12)).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        # A malformed hash must fail closed, not raise into the request.
        return False


def generate_password(length: int = 16) -> str:
    return secrets.token_urlsafe(length)[:length]


# -------------------------------------------------------------------- JWT
def _encode(
    subject: str,
    token_type: TokenType,
    expires_delta: timedelta,
    claims: dict[str, Any] | None = None,
) -> str:
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": subject,
        "type": token_type,
        "iat": int(now.timestamp()),
        "exp": int((now + expires_delta).timestamp()),
        "jti": uuid.uuid4().hex,
    }
    if claims:
        payload.update(claims)
    return jwt.encode(payload, settings.secret_key, algorithm=settings.algorithm)


def create_access_token(
    subject: str | uuid.UUID,
    scopes: list[str] | None = None,
    **claims: Any,
) -> str:
    return _encode(
        str(subject),
        "access",
        timedelta(minutes=settings.access_token_ttl_minutes),
        {"scopes": scopes or [], **claims},
    )


def create_refresh_token(subject: str | uuid.UUID) -> str:
    return _encode(str(subject), "refresh", timedelta(days=settings.refresh_token_ttl_days))


def create_download_token(licence_id: str | uuid.UUID, plan_id: str | uuid.UUID, fmt: str) -> str:
    """Short-lived grant for one file.

    The token carries the licence it was issued against; the download endpoint
    still re-checks entitlement in the database before streaming anything.
    """
    return _encode(
        str(licence_id),
        "download",
        timedelta(seconds=settings.download_token_ttl_seconds),
        {"plan_id": str(plan_id), "fmt": fmt},
    )


def decode_token(token: str, expected_type: TokenType | None = None) -> dict[str, Any]:
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
    except InvalidTokenError as exc:
        raise TokenError(str(exc)) from exc

    if expected_type and payload.get("type") != expected_type:
        raise TokenError(f"Expected a {expected_type} token.")

    return payload


# ------------------------------------------------------------- API keys
def generate_api_key() -> tuple[str, str]:
    """Return (plaintext, hash). Only the hash is stored."""
    raw = f"ind_{secrets.token_urlsafe(32)}"
    return raw, hash_api_key(raw)


def hash_api_key(raw: str) -> str:
    import hashlib

    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def api_keys_match(raw: str, stored_hash: str) -> bool:
    return hmac.compare_digest(hash_api_key(raw), stored_hash)


def sign_payload(payload: str) -> str:
    """HMAC used to sign outbound webhooks so receivers can verify us."""
    import hashlib

    return hmac.new(
        settings.secret_key.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256
    ).hexdigest()
