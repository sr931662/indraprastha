"""Outbound email.

The rule under test is that the queue never lies. Before this, `_deliver()`
logged the message and then marked the row `sent` — so in production, with no
SMTP host configured, every acknowledgement silently went nowhere while the
admin console showed a green "sent" row. A queue that reports success it did not
achieve is worse than one that fails loudly.
"""

from __future__ import annotations

import pytest

from app.automation.worker import run_once
from app.core.config import settings
from app.core.database import SessionLocal
from app.models.automation import OutboundMessage
from app.services import mail

pytestmark = pytest.mark.anyio


async def _queue(subject: str = "Test", to: str = "queued@example.com") -> OutboundMessage:
    async with SessionLocal() as session:
        message = OutboundMessage(
            channel="email",
            to_address=to,
            subject=subject,
            body="Body copy.",
            status="queued",
        )
        session.add(message)
        await session.commit()
        return message


async def test_unconfigured_smtp_suppresses_rather_than_faking_success() -> None:
    assert not settings.mail_enabled, "the test environment has no SMTP host"

    queued = await _queue(to="suppressed@example.com")
    await run_once()

    async with SessionLocal() as session:
        row = await session.get(OutboundMessage, queued.id)

    assert row is not None
    assert row.status == "suppressed", "an undelivered message must not be marked sent"
    assert row.sent_at is None
    assert "SMTP" in (row.error or ""), "the row should say why it was not sent"


async def test_delivery_raises_when_unconfigured() -> None:
    """The transport refuses rather than returning a misleading success."""
    message = OutboundMessage(
        channel="email", to_address="x@example.com", subject="S", body="B"
    )
    with pytest.raises(mail.MailNotConfigured):
        await mail.deliver(message)


async def test_message_carries_the_headers_a_provider_needs() -> None:
    message = OutboundMessage(
        channel="email",
        to_address="buyer@example.com",
        subject="Your licence",
        body="Licence code inside.",
        template_key="licence_issued",
        cc=["studio@example.com"],
    )

    mime = mail.build_message(message)

    assert mime["To"] == "buyer@example.com"
    assert mime["Subject"] == "Your licence"
    assert mime["Cc"] == "studio@example.com"
    assert "indraprastha" in mime["From"].lower()
    # Lets a support thread be traced back to the row that produced it.
    assert mime["X-Indraprastha-Template"] == "licence_issued"
    assert "Licence code inside." in mime.get_content()


async def test_subject_is_never_empty_on_the_wire() -> None:
    """Some providers reject a message with no Subject header at all."""
    message = OutboundMessage(channel="email", to_address="x@example.com", subject="", body="B")
    assert mail.build_message(message)["Subject"] == "(no subject)"
