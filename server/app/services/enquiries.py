"""Public enquiries: abuse checks, idempotency and private documents.

The website is the only caller, but anyone can call it, so everything the
browser claims is checked again here.
"""

from __future__ import annotations

import re
import time
import uuid
from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.errors import BusinessRuleError, NotFoundError, RateLimitError
from app.core.types import as_utc
from app.models.crm import Lead, LeadDocument

MAX_DOCUMENTS = 5
MAX_DOCUMENT_BYTES = 10 * 1024 * 1024
#: Documents may be attached only while the visitor is still on the page.
ATTACH_WINDOW = timedelta(minutes=30)

#: Extension -> (MIME we store, leading bytes that prove it). The browser's
#: Content-Type is ignored: it is whatever the sender typed.
SIGNATURES: dict[str, tuple[str, tuple[bytes, ...]]] = {
    ".pdf": ("application/pdf", (b"%PDF-",)),
    ".jpg": ("image/jpeg", (b"\xff\xd8\xff",)),
    ".jpeg": ("image/jpeg", (b"\xff\xd8\xff",)),
    ".png": ("image/png", (b"\x89PNG\r\n\x1a\n",)),
    ".webp": ("image/webp", (b"RIFF",)),
    ".dwg": ("image/vnd.dwg", (b"AC10",)),
}


class SubmissionLimiter:
    """A tighter window than the global write limit, for forms only.

    Five enquiries in ten minutes is generous for a person and useless to a
    script. Per process, like the global limiter.
    """

    def __init__(self, limit: int = 5, window: int = 600) -> None:
        self.limit, self.window = limit, window
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, client: str) -> None:
        now = time.monotonic()
        hits = self._hits[client]
        while hits and now - hits[0] > self.window:
            hits.popleft()
        if len(hits) >= self.limit:
            raise RateLimitError(
                "You have sent several enquiries already. Please wait a few minutes, or email us."
            )
        hits.append(now)
        if len(self._hits) > 10_000:
            for key in [k for k, v in self._hits.items() if not v or now - v[-1] > self.window]:
                self._hits.pop(key, None)

    def reset(self) -> None:
        self._hits.clear()


limiter = SubmissionLimiter()


async def find_submission(session: AsyncSession, submission_id: str | None) -> Lead | None:
    if not submission_id:
        return None
    result = await session.execute(select(Lead).where(Lead.submission_id == submission_id))
    return result.unique().scalar_one_or_none()


def display_name(filename: str | None) -> str:
    """A safe label for the console. Never used as a path."""
    name = re.sub(r"[^\w.\- ()]+", "_", Path((filename or "document").replace("\\", "/")).name)
    return name[-200:] or "document"


async def attach_document(
    session: AsyncSession, *, submission_id: str, filename: str | None, raw: bytes
) -> LeadDocument:
    lead = await find_submission(session, submission_id)
    if lead is None or datetime.now(UTC) - as_utc(lead.created_at) > ATTACH_WINDOW:
        raise NotFoundError("Enquiry")
    if len(lead.documents) >= MAX_DOCUMENTS:
        raise BusinessRuleError(f"An enquiry can carry at most {MAX_DOCUMENTS} documents.")
    if not raw:
        raise BusinessRuleError("That file is empty.")
    if len(raw) > MAX_DOCUMENT_BYTES:
        raise BusinessRuleError("Each document must be 10 MB or smaller.")

    suffix = Path(filename or "").suffix.lower()
    mime, signatures = SIGNATURES.get(suffix, ("", ()))
    if not mime or not raw.startswith(signatures):
        raise BusinessRuleError("Documents must be PDF, JPG, PNG, WebP or DWG files.")

    # Outside the statically served tree: there is no URL for these.
    relative = f"enquiries/{lead.id.hex}/{uuid.uuid4().hex}{suffix}"
    target = settings.media_root / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(raw)

    document = LeadDocument(
        lead_id=lead.id,
        original_filename=display_name(filename),
        storage_path=relative,
        mime_type=mime,
        size_bytes=len(raw),
    )
    session.add(document)
    await session.flush()
    return document
