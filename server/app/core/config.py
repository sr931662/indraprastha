"""Application settings.

Every environment-dependent value is read once, here, and validated. Nothing
else in the codebase touches os.environ.

`validate_production()` runs at import time and refuses to boot a production
process that is still carrying development defaults. A misconfiguration that
only shows up as a security hole under load is worse than a crash at startup.
"""

from __future__ import annotations

import re
import secrets
from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import parse_qsl, urlencode

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent.parent

# Sentinel values that must never survive into production.
DEV_SECRET = "change-me"
DEV_PASSWORD = "ChangeMe!2026"

#: libpq connection parameters that asyncpg has no equivalent for. They are
#: valid in a URL a managed host gives you, and fatal if forwarded verbatim.
_LIBPQ_ONLY_PARAMS = frozenset(
    {
        "channel_binding",
        "gssencmode",
        "krbsrvname",
        "options",
        "passfile",
        "service",
        "sslcompression",
        "sslcrl",
        "sslsni",
        "target_session_attrs",
    }
)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # ---------------------------------------------------------- application
    app_name: str = "Indraprastha Platform API"
    environment: Literal["development", "staging", "production"] = "development"
    debug: bool = True
    api_prefix: str = "/api"
    version: str = "1.0.0"
    site_url: str = "http://localhost:5173"

    # ------------------------------------------------------------- database
    database_url: str = "sqlite+aiosqlite:///./indraprastha.db"
    db_echo: bool = False
    db_pool_size: int = 10
    db_max_overflow: int = 20
    db_pool_recycle: int = 1800

    # ------------------------------------------------------------- security
    secret_key: str = DEV_SECRET
    algorithm: str = "HS256"
    access_token_ttl_minutes: int = 30
    refresh_token_ttl_days: int = 14
    download_token_ttl_seconds: int = 300

    rate_limit_read: int = 300
    rate_limit_write: int = 40

    # ----------------------------------------------------------------- CORS
    # NoDecode is load-bearing. Without it pydantic-settings JSON-parses any
    # list-typed field coming from the environment BEFORE a validator runs, so
    # `CORS_ORIGINS=https://a.com,https://b.com` — the form this project's own
    # .env.example documents, and the only form a hosting dashboard makes easy —
    # crashes the process at import with a JSONDecodeError. NoDecode hands the
    # raw string to `_split_origins` instead.
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"]
    )

    # -------------------------------------------------------------- content
    # Demonstration records carry `is_sample`. Unset means "everywhere except
    # production"; set it only to preview the production site locally.
    show_samples: bool | None = None

    # -------------------------------------------------------------- storage
    media_root: Path = BASE_DIR / "media"
    media_url: str = "/media"
    max_upload_mb: int = 25

    # ----------------------------------------------------------------- mail
    # With no SMTP host configured, outbound messages are queued and logged
    # rather than sent — so development never emails a real client by accident.
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_use_tls: bool = True
    mail_from: str = "Indraprastha Engineers <studio@indraprastha.design>"
    mail_reply_to: str | None = None
    mail_bcc_archive: str | None = None

    # -------------------------------------------------------------- payments
    payment_provider: str = "sandbox"
    payment_key_id: str | None = None
    payment_key_secret: str | None = None
    payment_webhook_secret: str | None = None

    # ----------------------------------------------------------- automation
    automation_enabled: bool = True
    automation_poll_seconds: int = 15
    automation_max_attempts: int = 3
    automation_batch_size: int = 25

    # ---------------------------------------------------------- observability
    log_level: str = "INFO"
    sentry_dsn: str | None = None

    # ------------------------------------------------------------ first run
    first_superuser_email: str = "admin@indraprastha.design"
    first_superuser_password: str = DEV_PASSWORD
    first_superuser_name: str = "Studio Administrator"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _split_origins(cls, value: object) -> object:
        """Accept a comma-separated string, a JSON array, or a list.

        Hosting dashboards make a JSON array painful to type correctly, so the
        comma form is the documented one and has to work.
        """
        if isinstance(value, str):
            text = value.strip()
            if text.startswith("["):
                import json

                try:
                    return json.loads(text)
                except ValueError as exc:
                    raise ValueError(
                        "CORS_ORIGINS looks like JSON but will not parse. Use a "
                        "comma-separated list instead: https://a.com,https://b.com"
                    ) from exc
            return [item.strip() for item in text.split(",") if item.strip()]
        return value

    @field_validator("database_url", mode="before")
    @classmethod
    def _async_driver(cls, value: object) -> object:
        """Coerce a sync Postgres URL to the async driver, and its query with it.

        Managed hosts hand out `postgres://…` or `postgresql://…`; SQLAlchemy's
        async engine needs `postgresql+asyncpg://…`. Rewriting it here is far
        kinder than a stack trace on first boot.

        Swapping the scheme is not enough on its own. Those same hosts append
        libpq connection parameters that only psycopg understands — Neon hands
        out `?sslmode=require&channel_binding=require` — and asyncpg rejects
        them one at a time, as `TypeError: connect() got an unexpected keyword
        argument 'sslmode'`, from inside the pool rather than at startup. So the
        query is normalised too: `sslmode` becomes asyncpg's `ssl` (the values
        are the same words), and parameters with no asyncpg equivalent are
        dropped rather than passed through to fail.
        """
        if not isinstance(value, str):
            return value
        if value.startswith("postgres://"):
            value = "postgresql://" + value[len("postgres://") :]
        if not value.startswith("postgresql://") and not value.startswith("postgresql+asyncpg://"):
            return value

        scheme, _, rest = value.partition("://")
        if scheme == "postgresql":
            scheme = "postgresql+asyncpg"
        base, sep, query = rest.partition("?")
        if not sep:
            return f"{scheme}://{base}"

        kept: list[tuple[str, str]] = []
        for key, val in parse_qsl(query, keep_blank_values=True):
            lowered = key.lower()
            if lowered == "sslmode":
                # libpq and asyncpg spell the modes identically.
                kept.append(("ssl", val))
            elif lowered in _LIBPQ_ONLY_PARAMS:
                continue
            else:
                kept.append((key, val))

        suffix = f"?{urlencode(kept)}" if kept else ""
        return f"{scheme}://{base}{suffix}"

    @property
    def samples_visible(self) -> bool:
        if self.is_production:
            return False
        return True if self.show_samples is None else self.show_samples

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def mail_enabled(self) -> bool:
        return bool(self.smtp_host)

    def validate_production(self) -> list[str]:
        """Return every production misconfiguration, not just the first.

        Listing them all means one deploy-fix cycle instead of five.
        """
        problems: list[str] = []

        if self.secret_key.startswith(DEV_SECRET) or len(self.secret_key) < 32:
            problems.append(
                "SECRET_KEY must be a unique random string of at least 32 characters. "
                f"Generate one with: python -c \"import secrets; print(secrets.token_urlsafe(48))\" "
                f"(suggestion: {secrets.token_urlsafe(48)})"
            )
        if self.first_superuser_password == DEV_PASSWORD:
            problems.append("FIRST_SUPERUSER_PASSWORD is still the documented default.")
        if self.debug:
            problems.append("DEBUG must be false in production.")
        if self.is_sqlite:
            problems.append(
                "DATABASE_URL points at SQLite. Use PostgreSQL in production — "
                "SQLite cannot serve concurrent writers."
            )
        if any(origin.startswith("http://") for origin in self.cors_origins):
            problems.append("CORS_ORIGINS contains a plain-http origin.")
        if "*" in self.cors_origins:
            problems.append(
                "CORS_ORIGINS cannot be '*' when credentials are allowed."
            )
        if self.payment_provider != "sandbox" and not self.payment_webhook_secret:
            problems.append(
                "PAYMENT_WEBHOOK_SECRET is required so payment callbacks can be verified."
            )
        if not self.mail_enabled:
            problems.append(
                "SMTP_HOST is not set — acknowledgement emails will queue but never send."
            )
        # Judge the path the way the *deployment* will, not the way the machine
        # running this check does. `Path("/mnt/media").is_absolute()` is False on
        # Windows because there is no drive letter, so a developer checking a
        # correct container config from a Windows laptop would be told their
        # perfectly valid MEDIA_ROOT was relative.
        media = str(self.media_root).replace("\\", "/")
        looks_absolute = media.startswith("/") or bool(re.match(r"^[A-Za-z]:/", media))

        if not looks_absolute:
            problems.append(
                f"MEDIA_ROOT ('{self.media_root}') is a relative path, so where "
                "uploads land depends on the process working directory. Use an "
                "absolute path on a mounted volume, e.g. MEDIA_ROOT=/mnt/media."
            )
        elif self.media_root.resolve().is_relative_to(BASE_DIR):
            problems.append(
                "MEDIA_ROOT is inside the application directory. On a container "
                "platform that filesystem is ephemeral, so uploaded drawings and "
                "images are lost on every redeploy. Point it at a mounted volume "
                "(for example MEDIA_ROOT=/mnt/media)."
            )

        return problems


@lru_cache
def get_settings() -> Settings:
    settings = Settings()

    if settings.is_production:
        problems = settings.validate_production()
        if problems:
            raise RuntimeError(
                "Refusing to start in production with an unsafe configuration:\n  - "
                + "\n  - ".join(problems)
            )

    settings.media_root.mkdir(parents=True, exist_ok=True)
    (settings.media_root / "public").mkdir(exist_ok=True)
    (settings.media_root / "protected").mkdir(exist_ok=True)
    (settings.media_root / "enquiries").mkdir(exist_ok=True)
    return settings


settings = get_settings()
