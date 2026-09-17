"""Structured logging and the request-id middleware.

The client sends `X-Request-Id` on every call (see client/src/lib/http.ts). We
honour it when present so a browser error can be traced straight to a log line.
"""

from __future__ import annotations

import json
import logging
import sys
import time
import uuid
from collections.abc import Awaitable, Callable

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from app.core.config import settings

ACCESS_LOGGER = logging.getLogger("app.access")


class JSONFormatter(logging.Formatter):
    """One JSON object per line — readable by any log shipper."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "ts": self.formatTime(record, "%Y-%m-%dT%H:%M:%S%z"),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        for key in ("request_id", "method", "path", "status_code", "duration_ms", "user_id"):
            value = getattr(record, key, None)
            if value is not None:
                payload[key] = value
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, default=str)


class ConsoleFormatter(logging.Formatter):
    """Human-readable format for local development."""

    def format(self, record: logging.LogRecord) -> str:
        base = f"{record.levelname:<8} {record.name:<22} {record.getMessage()}"
        rid = getattr(record, "request_id", None)
        if rid:
            base += f"  [{rid[:8]}]"
        if record.exc_info:
            base += "\n" + self.formatException(record.exc_info)
        return base


def configure_logging() -> None:
    """Install one handler on the root logger and quieten the libraries.

    Third-party loggers are pinned explicitly because several of them (aiosqlite
    and asyncio especially) log at DEBUG per statement — inheriting a DEBUG root
    turns a single seed run into tens of thousands of useless lines.
    """
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(ConsoleFormatter() if settings.debug else JSONFormatter())

    level = getattr(logging, settings.log_level.upper(), logging.INFO)

    root = logging.getLogger()
    root.handlers = [handler]
    root.setLevel(level)

    for name, noisy_level in {
        "aiosqlite": logging.WARNING,
        "asyncio": logging.WARNING,
        "alembic": logging.INFO,
        "multipart": logging.WARNING,
        "python_multipart": logging.WARNING,
        "httpx": logging.WARNING,
        "httpcore": logging.WARNING,
        "uvicorn.error": logging.INFO,
    }.items():
        logging.getLogger(name).setLevel(noisy_level)

    # uvicorn duplicates access logs; ours carry the request id.
    logging.getLogger("uvicorn.access").disabled = True
    logging.getLogger("sqlalchemy.engine").setLevel(
        logging.INFO if settings.db_echo else logging.WARNING
    )


class RequestContextMiddleware(BaseHTTPMiddleware):
    """Assigns a request id, times the request and logs the outcome."""

    async def dispatch(
        self, request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        request_id = request.headers.get("X-Request-Id") or uuid.uuid4().hex
        request.state.request_id = request_id

        started = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            duration = (time.perf_counter() - started) * 1000
            ACCESS_LOGGER.exception(
                "request failed",
                extra={
                    "request_id": request_id,
                    "method": request.method,
                    "path": request.url.path,
                    "duration_ms": round(duration, 2),
                },
            )
            # Return the 500 here rather than re-raising it.
            #
            # An exception that escapes this middleware is caught by Starlette's
            # ServerErrorMiddleware, which sits *outside* CORSMiddleware — so its
            # response carries no Access-Control-Allow-Origin header. A browser
            # then reports a cross-origin failure and shows nothing about the
            # actual error, which is how a plain 500 in the CMS save endpoint
            # spent an afternoon looking like a CORS misconfiguration.
            #
            # This middleware is inner to CORS, so a response built here travels
            # back out through it and reaches the browser with its real status.
            from app.core.errors import _envelope

            response = _envelope(
                request,
                500,
                "Something went wrong on our side.",
                "internal_error",
            )
            response.headers["X-Request-Id"] = request_id
            response.headers["X-Response-Time"] = f"{duration:.2f}ms"
            return response

        duration = (time.perf_counter() - started) * 1000
        response.headers["X-Request-Id"] = request_id
        response.headers["X-Response-Time"] = f"{duration:.2f}ms"

        ACCESS_LOGGER.info(
            "%s %s -> %s",
            request.method,
            request.url.path,
            response.status_code,
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "duration_ms": round(duration, 2),
                "user_id": getattr(request.state, "user_id", None),
            },
        )
        return response


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Baseline hardening headers on every response."""

    async def dispatch(
        self, request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy", "geolocation=(), microphone=(), camera=()"
        )
        if settings.is_production:
            response.headers.setdefault(
                "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
            )
        return response
