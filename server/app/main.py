"""Application factory.

Middleware order is significant and runs outermost-first on the way in:

1. `RequestContextMiddleware` — stamps a request id before anything can fail,
   so every error envelope and log line can be correlated.
2. `SecurityHeadersMiddleware` — applies to responses, including error ones.
3. `RateLimitMiddleware` — rejects before any database work happens.
4. `GZipMiddleware` — compresses whatever the stack finally produced.
5. `CORSMiddleware` — innermost, so pre-flight is answered cheaply.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import time
from collections import defaultdict, deque
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware

from app.api.admin import router as admin_router
from app.api.public import router as public_router
from app.core.config import settings
from app.core.database import engine, ping
from app.core.errors import register_exception_handlers
from app.core.logging import (
    RequestContextMiddleware,
    SecurityHeadersMiddleware,
    configure_logging,
)

logger = logging.getLogger("app")


# ---------------------------------------------------------------- middleware
class RateLimitMiddleware(BaseHTTPMiddleware):
    """Sliding-window limiter, per client address.

    In-process and therefore per-worker: this is abuse dampening, not a quota
    system. Behind more than one worker, move the window to Redis — the shape of
    the check does not change. Writes get a much tighter budget than reads
    because that is where the expensive work and the spam live.
    """

    def __init__(self, app, read_limit: int, write_limit: int, window: int = 60) -> None:
        super().__init__(app)
        self.read_limit = read_limit
        self.write_limit = write_limit
        self.window = window
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def _client(self, request: Request) -> str:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip()
        return request.client.host if request.client else "unknown"

    async def dispatch(self, request: Request, call_next):
        if request.method == "OPTIONS" or request.url.path.endswith("/health"):
            return await call_next(request)

        limit = self.write_limit if request.method in {"POST", "PUT", "PATCH", "DELETE"} else self.read_limit
        key = f"{self._client(request)}:{request.method in {'GET', 'HEAD'}}"
        now = time.monotonic()
        window = self._hits[key]

        while window and now - window[0] > self.window:
            window.popleft()

        if len(window) >= limit:
            retry_after = int(self.window - (now - window[0])) + 1
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={
                    "detail": "Too many requests. Please slow down.",
                    "error": {"code": "rate_limited", "status": 429, "retry_after": retry_after},
                },
                headers={"Retry-After": str(retry_after)},
            )

        window.append(now)

        # Bound the dictionary so a stream of distinct addresses cannot grow it
        # without limit.
        if len(self._hits) > 10_000:
            for stale in [k for k, v in self._hits.items() if not v or now - v[-1] > self.window]:
                self._hits.pop(stale, None)

        return await call_next(request)


# ----------------------------------------------------------------- lifespan
@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    configure_logging()
    logger.info("Starting %s (%s)", settings.app_name, settings.environment)

    # SENTRY_DSN was a setting nothing read, which is the same as not having
    # error tracking while believing you do.
    if settings.sentry_dsn:
        try:
            import sentry_sdk

            sentry_sdk.init(
                dsn=settings.sentry_dsn,
                environment=settings.environment,
                release=settings.version,
                # Sampled, not exhaustive: full tracing on a busy API costs more
                # than it tells you.
                traces_sample_rate=0.1,
                send_default_pii=False,
            )
            logger.info("Sentry initialised")
        except ImportError:
            logger.warning("SENTRY_DSN is set but sentry-sdk is not installed.")

    if not await ping():
        # Fail loudly at boot rather than serving 500s: an orchestrator can
        # restart a crashed container, but not a healthy-looking broken one.
        logger.error("Database is unreachable at startup")
        if settings.environment == "production":
            raise RuntimeError("Database is unreachable.")

    worker_task: asyncio.Task | None = None
    if settings.automation_enabled:
        from app.automation.worker import run_forever

        worker_task = asyncio.create_task(run_forever(), name="automation-worker")
        logger.info("Automation worker started (poll %ss)", settings.automation_poll_seconds)

    try:
        yield
    finally:
        if worker_task is not None:
            worker_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await worker_task
        await engine.dispose()
        logger.info("Shutdown complete")


# --------------------------------------------------------------------- app
def create_app() -> FastAPI:
    production = settings.environment == "production"

    app = FastAPI(
        title=settings.app_name,
        version=settings.version,
        description=(
            "Backend for Indraprastha Engineers & Architects — public site, "
            "floor-plan marketplace, CMS, CRM, ERP and automation."
        ),
        lifespan=lifespan,
        # Interactive docs are useful in every environment except the one where
        # they hand an attacker a map.
        docs_url=None if production else "/docs",
        redoc_url=None if production else "/redoc",
        openapi_url=None if production else "/openapi.json",
        default_response_class=JSONResponse,
    )

    app.add_middleware(RequestContextMiddleware)
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(
        RateLimitMiddleware,
        read_limit=settings.rate_limit_read,
        write_limit=settings.rate_limit_write,
    )
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-API-Key", "X-Request-ID"],
        expose_headers=["X-Request-ID", "X-Response-Time"],
        max_age=3600,
    )

    register_exception_handlers(app)

    app.include_router(public_router, prefix=settings.api_prefix)
    app.include_router(admin_router, prefix=f"{settings.api_prefix}/admin")

    # Public media only. Protected artefacts live under `media/protected` and
    # are reachable exclusively through a download grant.
    public_media = settings.media_root / "public"
    public_media.mkdir(parents=True, exist_ok=True)
    # Uploads are addressed as `{media_url}/public/<file>` (see the upload
    # endpoint), so that is the path this tree must answer on. The bare
    # `{media_url}` mount is kept for any link written in the older form.
    app.mount(
        f"{settings.media_url}/public", StaticFiles(directory=public_media), name="media-public"
    )
    app.mount(settings.media_url, StaticFiles(directory=public_media), name="media")

    @app.get("/", include_in_schema=False)
    async def root() -> dict:
        return {
            "name": settings.app_name,
            "version": settings.version,
            "docs": None if production else "/docs",
            "api": settings.api_prefix,
        }

    @app.get("/health", include_in_schema=False)
    async def health() -> Response:
        """Liveness probe at the root, for load balancers that expect it there."""
        healthy = await ping()
        return JSONResponse(
            status_code=200 if healthy else 503,
            content={"status": "ok" if healthy else "degraded"},
        )

    return app


app = create_app()
