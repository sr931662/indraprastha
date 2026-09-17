"""Cross-instance coordination via PostgreSQL advisory locks.

Two things in this application must not run concurrently across instances, and
both become live problems the moment a container platform scales past one:

* **Migrations.** Every container runs `alembic upgrade head` at startup. Three
  instances booting together means three processes applying the same DDL, which
  ends in a duplicate-table error at best and a half-applied schema at worst.
* **The automation worker.** It polls for queued work. N pollers means the same
  enquiry acknowledgement is sent N times.

Advisory locks are the right tool because they need no table, are released
automatically if a process dies, and are namespaced by a key the application
chooses. On SQLite there is only ever one process, so locking is a no-op.
"""

from __future__ import annotations

import hashlib
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from sqlalchemy import text

from app.core.config import settings
from app.core.database import engine

logger = logging.getLogger("app.locks")

# Namespaces, so two unrelated locks cannot collide.
MIGRATION_LOCK = "indraprastha:migrations"
WORKER_LOCK = "indraprastha:automation-worker"


def lock_key(name: str) -> int:
    """Map a readable name to the signed 64-bit integer Postgres expects.

    A hash rather than a hand-assigned number: nobody has to maintain a registry
    of magic integers, and two features cannot accidentally pick the same one.
    """
    digest = hashlib.sha256(name.encode("utf-8")).digest()
    return int.from_bytes(digest[:8], "big", signed=True)


@asynccontextmanager
async def advisory_lock(name: str, *, wait: bool = False) -> AsyncIterator[bool]:
    """Hold a cross-instance lock for the duration of the block.

    Yields whether the lock was acquired. With `wait=False` a losing caller gets
    `False` immediately and should skip its work — that is the behaviour the
    worker wants, because the next poll comes around in seconds anyway.

    With `wait=True` the caller blocks until the holder releases, which is what
    migrations want: the second instance should proceed *after* the first has
    finished, not skip the schema update and start serving against an old one.
    """
    if settings.is_sqlite:
        # Single process by definition; a lock would be ceremony with no effect.
        yield True
        return

    key = lock_key(name)

    # A dedicated connection: an advisory lock is held by the *session* that
    # took it, so borrowing a pooled request connection would release the lock
    # at an arbitrary later moment.
    async with engine.connect() as connection:
        if wait:
            await connection.execute(text("SELECT pg_advisory_lock(:key)"), {"key": key})
            acquired = True
        else:
            result = await connection.execute(
                text("SELECT pg_try_advisory_lock(:key)"), {"key": key}
            )
            acquired = bool(result.scalar())

        if not acquired:
            logger.debug("Lock %s already held elsewhere; skipping.", name)
            yield False
            return

        try:
            yield True
        finally:
            try:
                await connection.execute(
                    text("SELECT pg_advisory_unlock(:key)"), {"key": key}
                )
            except Exception:  # pragma: no cover - connection already gone
                # The lock dies with the connection, so a failure here is noise.
                logger.debug("Could not explicitly release lock %s.", name)
