"""Outbound email transport.

Delivery is separated from queueing on purpose: `OutboundMessage` rows are
written inside the request that caused them, and this module is the only thing
that talks to an SMTP server. That means a provider outage degrades into a
backlog rather than a failed checkout.

The important rule here is that **a message is only marked sent when something
actually sent it**. An unconfigured environment suppresses explicitly rather
than quietly reporting success — a queue that lies is worse than one that fails.
"""

from __future__ import annotations

import logging
from email.message import EmailMessage
from email.utils import formataddr, parseaddr

import aiosmtplib

from app.core.config import settings
from app.models.automation import OutboundMessage

logger = logging.getLogger("app.mail")


class MailNotConfigured(RuntimeError):
    """Raised when delivery is attempted with no SMTP host configured."""


def build_message(message: OutboundMessage) -> EmailMessage:
    """Render a queued row into a MIME message."""
    mime = EmailMessage()

    name, address = parseaddr(settings.mail_from)
    mime["From"] = formataddr((name, address)) if name else address
    mime["To"] = message.to_address
    mime["Subject"] = message.subject or "(no subject)"

    if message.cc:
        mime["Cc"] = ", ".join(message.cc)
    if settings.mail_reply_to:
        mime["Reply-To"] = settings.mail_reply_to
    if settings.mail_bcc_archive:
        mime["Bcc"] = settings.mail_bcc_archive

    # Lets a support conversation be traced back to the row that produced it.
    mime["X-Indraprastha-Message-Id"] = str(message.id)
    if message.template_key:
        mime["X-Indraprastha-Template"] = message.template_key

    mime.set_content(message.body or "")
    return mime


async def deliver(message: OutboundMessage) -> dict[str, str]:
    """Send one message over SMTP.

    Raises on failure so the worker can count the attempt and retry; the caller
    owns the retry policy, not this function.
    """
    if not settings.mail_enabled:
        raise MailNotConfigured(
            "SMTP_HOST is not configured, so this message cannot be delivered."
        )

    mime = build_message(message)

    # `start_tls` on 587 (submission) and implicit TLS on 465 are the two
    # conventional setups; picking by port avoids a second config flag that is
    # easy to get subtly wrong.
    use_implicit_tls = settings.smtp_port == 465

    await aiosmtplib.send(
        mime,
        hostname=settings.smtp_host,
        port=settings.smtp_port,
        username=settings.smtp_user or None,
        password=settings.smtp_password or None,
        start_tls=settings.smtp_use_tls and not use_implicit_tls,
        use_tls=use_implicit_tls,
        timeout=20,
    )

    logger.info(
        "Delivered message %s to %s",
        message.id,
        message.to_address,
        extra={"template": message.template_key},
    )
    return {"transport": "smtp", "host": str(settings.smtp_host)}
