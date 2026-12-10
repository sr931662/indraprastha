"""Domain exceptions and the handlers that shape every error response.

The client in /client already parses FastAPI's two error shapes:
  * `{"detail": "..."}`                       — HTTPException
  * `{"detail": [{"loc": [...], "msg": ...}]}` — 422 validation
Both are preserved here; an extra `error` envelope carries a stable machine
code and the request id for log correlation.
"""

from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("app.errors")


class AppError(Exception):
    """Base class for expected, domain-level failures."""

    status_code: int = status.HTTP_400_BAD_REQUEST
    code: str = "app_error"

    def __init__(self, message: str, *, code: str | None = None, **extra: Any) -> None:
        super().__init__(message)
        self.message = message
        if code:
            self.code = code
        self.extra = extra


class NotFoundError(AppError):
    status_code = status.HTTP_404_NOT_FOUND
    code = "not_found"

    def __init__(self, resource: str, identifier: Any = None) -> None:
        message = f"{resource} not found" if identifier is None else f"{resource} '{identifier}' not found"
        super().__init__(message, resource=resource)


class ConflictError(AppError):
    status_code = status.HTTP_409_CONFLICT
    code = "conflict"


class PermissionDeniedError(AppError):
    status_code = status.HTTP_403_FORBIDDEN
    code = "permission_denied"

    def __init__(self, message: str = "You do not have permission to do that.") -> None:
        super().__init__(message)


class AuthenticationError(AppError):
    status_code = status.HTTP_401_UNAUTHORIZED
    code = "not_authenticated"

    def __init__(self, message: str = "Not authenticated.") -> None:
        super().__init__(message)


class ValidationError(AppError):
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT
    code = "validation_error"

    def __init__(self, message: str, field_errors: dict[str, str] | None = None) -> None:
        super().__init__(message, field_errors=field_errors or {})


class RateLimitError(AppError):
    status_code = status.HTTP_429_TOO_MANY_REQUESTS
    code = "rate_limited"


class BusinessRuleError(AppError):
    """A request that is well-formed but not allowed by the domain rules."""

    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT
    code = "business_rule"


def _envelope(
    request: Request,
    status_code: int,
    detail: Any,
    code: str,
    extra: dict[str, Any] | None = None,
) -> JSONResponse:
    body: dict[str, Any] = {
        "detail": detail,
        "error": {
            "code": code,
            "status": status_code,
            "request_id": getattr(request.state, "request_id", None),
        },
    }
    if extra:
        body["error"].update(extra)
    return JSONResponse(status_code=status_code, content=body)


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(request: Request, exc: AppError) -> JSONResponse:
        if exc.status_code >= 500:
            logger.exception("Unhandled domain error", exc_info=exc)
        return _envelope(request, exc.status_code, exc.message, exc.code, exc.extra)

    @app.exception_handler(RequestValidationError)
    async def _validation(request: Request, exc: RequestValidationError) -> JSONResponse:
        # Keep FastAPI's native list shape — the client turns it into per-field
        # form errors.
        return _envelope(
            request,
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            [
                {"loc": list(err.get("loc", [])), "msg": err.get("msg", ""), "type": err.get("type", "")}
                for err in exc.errors()
            ],
            "validation_error",
        )

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        return _envelope(request, exc.status_code, exc.detail, "http_error")

    @app.exception_handler(IntegrityError)
    async def _integrity(request: Request, exc: IntegrityError) -> JSONResponse:
        logger.warning("Integrity error: %s", exc)
        return _envelope(
            request,
            status.HTTP_409_CONFLICT,
            "That change conflicts with an existing record.",
            "integrity_error",
        )

    @app.exception_handler(Exception)
    async def _unhandled(request: Request, exc: Exception) -> JSONResponse:
        # Never leak internals to the client; the request id ties it to the log.
        logger.exception("Unhandled exception", exc_info=exc)
        return _envelope(
            request,
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "Something went wrong on our side.",
            "internal_error",
        )
