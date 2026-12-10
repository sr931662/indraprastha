"""Test fixtures.

Every test runs against a fresh in-memory-backed SQLite file so the suite never
touches a developer's working database, and the automation worker is disabled so
tests are deterministic rather than racing a background poller.
"""

from __future__ import annotations

import asyncio
import os
import tempfile
from collections.abc import AsyncGenerator
from pathlib import Path

import pytest

# Must be set before app.core.config is imported anywhere.
TEST_DB = Path(__file__).parent / "test.db"
os.environ.update(
    ENVIRONMENT="development",
    DEBUG="true",
    LOG_LEVEL="WARNING",
    DATABASE_URL=f"sqlite+aiosqlite:///{TEST_DB.as_posix()}",
    SECRET_KEY="test-secret-key-not-used-anywhere-real-0123456789",
    # Left ON: this flag is a global kill switch for the engine, not just the
    # background loop, and switching it off would make every automation test
    # pass vacuously. The background poller is avoided a different way — the
    # client fixture runs the app without its lifespan, and the worker only
    # starts there. Tests drive the engine explicitly with `run_once()`.
    # Uploads made by tests must not land in the developer's media folder.
    MEDIA_ROOT=tempfile.mkdtemp(prefix="indraprastha-media-"),
    AUTOMATION_ENABLED="true",
    FIRST_SUPERUSER_EMAIL="admin@indraprastha-test.com",
    FIRST_SUPERUSER_PASSWORD="TestAdminPassword!1",
    RATE_LIMIT_READ="100000",
    RATE_LIMIT_WRITE="100000",
)

import httpx  # noqa: E402
from sqlalchemy.ext.asyncio import AsyncSession  # noqa: E402

from app.core.database import SessionLocal, create_all, drop_all, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def event_loop():
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest.fixture(scope="session", autouse=True)
async def database() -> AsyncGenerator[None, None]:
    TEST_DB.unlink(missing_ok=True)
    await create_all()

    from app import seed as seeder

    async with SessionLocal() as session:
        await seeder.seed_core(session)
        await seeder.seed_demo(session)
        await session.commit()

    yield

    await drop_all()
    await engine.dispose()
    TEST_DB.unlink(missing_ok=True)


@pytest.fixture
async def session() -> AsyncGenerator[AsyncSession, None]:
    async with SessionLocal() as db:
        yield db
        await db.rollback()


@pytest.fixture
async def client() -> AsyncGenerator[httpx.AsyncClient, None]:
    """An HTTP client bound to the app, deliberately without its lifespan.

    Skipping lifespan is what keeps the background automation worker out of the
    test process — tests drive the engine themselves so results are
    deterministic. The schema and seed come from the `database` fixture instead.
    """
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
        yield http


@pytest.fixture
async def admin_token(client: httpx.AsyncClient) -> str:
    response = await client.post(
        "/api/admin/auth/login",
        json={"email": "admin@indraprastha-test.com", "password": "TestAdminPassword!1"},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


@pytest.fixture
def auth(admin_token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {admin_token}"}
