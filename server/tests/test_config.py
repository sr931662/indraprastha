"""Configuration parsing.

These exist because of a real failure: `CORS_ORIGINS=https://a.com,https://b.com`
set as an **environment variable** crashed the process at import with a
JSONDecodeError. pydantic-settings JSON-decodes a list-typed field before any
validator runs, so the comma form — the one this project's own .env.example
documents, and the only one a hosting dashboard makes easy to type — was the
one form that could not work.

It was invisible locally because a value in `.env` takes a different source
path, and the production config check never ran: the app died before it.
"""

from __future__ import annotations

import pytest

from app.core.config import Settings


def build(monkeypatch, **env: str) -> Settings:
    """Build Settings from the environment alone.

    `_env_file=None` is what makes these tests meaningful: the developer's .env
    would otherwise supply the values and the environment path — the one that
    broke — would never be exercised.
    """
    for key, value in env.items():
        monkeypatch.setenv(key, value)
    return Settings(_env_file=None)


def test_comma_separated_origins_from_the_environment(monkeypatch):
    """The documented form. This is the case that used to crash at boot."""
    settings = build(monkeypatch, CORS_ORIGINS="https://a.com,https://b.com")
    assert settings.cors_origins == ["https://a.com", "https://b.com"]


def test_json_array_origins(monkeypatch):
    settings = build(monkeypatch, CORS_ORIGINS='["https://a.com","https://b.com"]')
    assert settings.cors_origins == ["https://a.com", "https://b.com"]


def test_single_origin(monkeypatch):
    settings = build(monkeypatch, CORS_ORIGINS="https://only.com")
    assert settings.cors_origins == ["https://only.com"]


def test_whitespace_is_trimmed(monkeypatch):
    settings = build(monkeypatch, CORS_ORIGINS=" https://a.com , https://b.com ")
    assert settings.cors_origins == ["https://a.com", "https://b.com"]


def test_broken_json_says_what_to_do(monkeypatch):
    """A half-typed JSON array should explain the fix, not raise a decoder error."""
    with pytest.raises(Exception) as caught:
        build(monkeypatch, CORS_ORIGINS='["https://a.com"')
    assert "comma-separated" in str(caught.value)


def test_postgres_url_is_rewritten_to_the_async_driver(monkeypatch):
    """Managed hosts hand out postgres://; SQLAlchemy's async engine needs asyncpg."""
    settings = build(monkeypatch, DATABASE_URL="postgres://u:p@host:5432/db")
    assert settings.database_url.startswith("postgresql+asyncpg://")


def test_sslmode_becomes_asyncpg_ssl(monkeypatch):
    """`sslmode` is a libpq parameter. asyncpg calls it `ssl`.

    Neon, Supabase and Render all hand out a URL ending `?sslmode=require`.
    Swapping only the scheme left that parameter in place, and asyncpg raised
    `TypeError: connect() got an unexpected keyword argument 'sslmode'` from
    inside the connection pool — after startup had already reported success.
    """
    settings = build(
        monkeypatch, DATABASE_URL="postgresql://u:p@host/db?sslmode=require"
    )
    assert settings.database_url.endswith("?ssl=require")
    assert "sslmode" not in settings.database_url


def test_libpq_only_parameters_are_dropped(monkeypatch):
    """Neon appends channel_binding, which asyncpg also refuses."""
    settings = build(
        monkeypatch,
        DATABASE_URL="postgres://u:p@host/db?sslmode=require&channel_binding=require",
    )
    assert settings.database_url.startswith("postgresql+asyncpg://")
    assert "channel_binding" not in settings.database_url
    assert settings.database_url.endswith("?ssl=require")


def test_unrecognised_parameters_are_left_alone(monkeypatch):
    """Only the known-incompatible ones are stripped; the rest are not ours to judge."""
    settings = build(
        monkeypatch, DATABASE_URL="postgresql://u:p@host/db?application_name=indra"
    )
    assert "application_name=indra" in settings.database_url


def test_a_url_without_a_query_is_untouched(monkeypatch):
    settings = build(monkeypatch, DATABASE_URL="postgresql://u:p@host:5432/db")
    assert settings.database_url == "postgresql+asyncpg://u:p@host:5432/db"


def test_sqlite_urls_are_not_rewritten(monkeypatch):
    settings = build(monkeypatch, DATABASE_URL="sqlite+aiosqlite:///./local.db")
    assert settings.database_url == "sqlite+aiosqlite:///./local.db"
    assert settings.is_sqlite


def test_production_check_lists_every_problem(monkeypatch):
    """One fix cycle, not five — the check reports all of them at once.

    SECRET_KEY is set explicitly here: the test suite's conftest supplies a
    valid one, so without overriding it this assertion would pass for the wrong
    reason on a broken checker.
    """
    settings = build(
        monkeypatch,
        ENVIRONMENT="production",
        DEBUG="true",
        SECRET_KEY="change-me",
        CORS_ORIGINS="http://insecure.com",
    )
    problems = " | ".join(settings.validate_production())

    assert "SECRET_KEY" in problems
    assert "DEBUG" in problems
    assert "plain-http" in problems
    # All of them, not just the first.
    assert len(settings.validate_production()) >= 3


def test_a_correct_production_config_reports_nothing(monkeypatch):
    """The check must be satisfiable, or it is just noise people learn to skip."""
    settings = build(
        monkeypatch,
        ENVIRONMENT="production",
        DEBUG="false",
        SECRET_KEY="x" * 48,
        FIRST_SUPERUSER_PASSWORD="a-real-generated-password",
        DATABASE_URL="postgresql+asyncpg://u:p@db:5432/app",
        CORS_ORIGINS="https://www.example.com",
        SMTP_HOST="smtp.example.com",
        MEDIA_ROOT="/mnt/media",
    )
    assert settings.validate_production() == []


async def test_a_server_error_still_carries_cors_headers() -> None:
    """A 500 must reach the browser as a 500, not as a CORS failure.

    Starlette's ServerErrorMiddleware sits outside CORSMiddleware, so an
    exception that escapes the stack produces a response with no
    Access-Control-Allow-Origin header. The browser reports only a blocked
    cross-origin request, and the real error never reaches whoever is looking
    at the console. That is not hypothetical: it hid a 500 in the CMS save
    endpoint behind a CORS message.
    """
    import httpx
    from fastapi import APIRouter

    from app.main import app

    router = APIRouter()

    @router.get("/boom")
    async def _boom() -> None:
        raise RuntimeError("deliberate")

    app.include_router(router, prefix="/__test")
    try:
        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
            response = await http.get(
                "/__test/boom", headers={"Origin": "http://localhost:5173"}
            )
    finally:
        app.router.routes = [
            r for r in app.router.routes if getattr(r, "path", "") != "/__test/boom"
        ]

    assert response.status_code == 500
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert response.json()["error"]["code"] == "internal_error"
