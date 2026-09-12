"""Shared schema primitives.

Public payloads are camelCase because that is what `client/src/types/index.ts`
already declares. Admin payloads stay snake_case — they are consumed by the CMS,
not by the marketing site, and matching the ORM keeps them readable.
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Any, TypeVar

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel

T = TypeVar("T")


class CamelModel(BaseModel):
    """Serialises as camelCase, accepts either casing on input."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
        ser_json_timedelta="float",
    )


class ORMModel(BaseModel):
    """snake_case admin schema bound to an ORM row."""

    model_config = ConfigDict(from_attributes=True)


class Paginated[T](CamelModel):
    items: list[T]
    total: int
    page: int
    page_size: int


class PageParams(BaseModel):
    page: int = Field(1, ge=1)
    page_size: int = Field(24, ge=1, le=100)

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


def paginate(items: list[Any], params: PageParams) -> dict[str, Any]:
    """Slice an in-memory result set into the client's `Paginated<T>` shape."""
    start = params.offset
    return {
        "items": items[start : start + params.page_size],
        "total": len(items),
        "page": params.page,
        "pageSize": params.page_size,
    }


class SubmissionResult(CamelModel):
    """The acknowledgement every public form expects back."""

    ok: bool = True
    reference: str
    received_at: datetime


class Message(BaseModel):
    detail: str


class Stat(CamelModel):
    value: float
    suffix: str = ""
    label: str


NonEmptyStr = Annotated[str, Field(min_length=1, max_length=400)]


class TrimmedModel(BaseModel):
    """Strips surrounding whitespace from every string field.

    Public forms are the messiest input the system takes; normalising here means
    no downstream service has to remember to `.strip()`.
    """

    @field_validator("*", mode="before")
    @classmethod
    def _trim(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value
