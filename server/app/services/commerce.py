"""Marketplace commerce: pricing, licence issuance and protected downloads.

The security posture of the whole marketplace lives here:

1. The *server* mints licences. The client caches one in localStorage for UI
   convenience, but that cache is never trusted.
2. Every download re-checks the licence in the database, then issues a
   single-use, short-lived, audited grant.
3. Preview drawings and source files are different artefacts. A visitor without
   a licence can never reach the latter, whatever the client sends.
"""

from __future__ import annotations

import secrets
import uuid
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.automation.events import Event, emit
from app.core.config import settings
from app.core.errors import BusinessRuleError, NotFoundError, PermissionDeniedError
from app.core.security import create_download_token, decode_token
from app.models.catalog import FloorPlan, PlanFile
from app.models.commerce import DownloadGrant, Licence, LicenceTierConfig, Order, PlanReview


async def tier_config(session: AsyncSession, key: str) -> LicenceTierConfig:
    result = await session.execute(select(LicenceTierConfig).where(LicenceTierConfig.key == key))
    tier = result.scalar_one_or_none()
    if tier is None:
        raise NotFoundError("Licence tier", key)
    return tier


async def quote(session: AsyncSession, plan: FloorPlan, tier_key: str) -> dict[str, Any]:
    """Price a licence. Computed server-side — the client never sends a price."""
    tier = await tier_config(session, tier_key)
    multiplier = Decimal(str(tier.multiplier or 1))

    price = (Decimal(str(plan.price or 0)) * multiplier).quantize(Decimal("1"))
    mrp = (Decimal(str(plan.mrp or 0)) * multiplier).quantize(Decimal("1"))

    return {
        "plan_id": str(plan.id),
        "plan_slug": plan.slug,
        "tier": tier.key,
        "tier_name": tier.name,
        "price": float(price),
        "mrp": float(mrp),
        "currency": "INR",
        "discount_percent": float((1 - price / mrp) * 100) if mrp else 0.0,
    }


async def _next_order_number(session: AsyncSession) -> str:
    year = datetime.now(UTC).year
    result = await session.execute(
        select(func.count()).select_from(Order).where(Order.number.like(f"ORD-{year}-%"))
    )
    return f"ORD-{year}-{(result.scalar() or 0) + 1:04d}"


async def create_order(
    session: AsyncSession,
    *,
    plan: FloorPlan,
    tier_key: str,
    buyer_name: str,
    buyer_email: str,
    buyer_phone: str | None = None,
    user_id: uuid.UUID | None = None,
    ip_address: str | None = None,
) -> Order:
    """Create a pending order.

    No licence exists until payment is confirmed — `confirm_payment` is the only
    path that issues one.
    """
    priced = await quote(session, plan, tier_key)
    subtotal = Decimal(str(priced["price"]))
    tax = (subtotal * Decimal("0.18")).quantize(Decimal("0.01"))

    order = Order(
        number=await _next_order_number(session),
        status="pending",
        buyer_name=buyer_name.strip(),
        buyer_email=buyer_email.strip().lower(),
        buyer_phone=buyer_phone,
        user_id=user_id,
        subtotal=subtotal,
        tax_amount=tax,
        total=subtotal + tax,
        ip_address=ip_address,
        meta={"plan_id": str(plan.id), "plan_slug": plan.slug, "tier": tier_key},
    )
    session.add(order)
    await session.flush()

    await emit(
        session,
        Event.ORDER_CREATED,
        entity_type="order",
        entity_id=order.id,
        payload={
            "number": order.number,
            "email": order.buyer_email,
            "name": order.buyer_name,
            "plan_slug": plan.slug,
            "tier": tier_key,
            "total": float(order.total),
        },
    )
    return order


async def confirm_payment(
    session: AsyncSession,
    order: Order,
    *,
    provider: str,
    payment_reference: str,
) -> Licence:
    """Mark an order paid and issue the licence.

    In production this runs from a verified provider webhook, never from a
    client-supplied success callback.
    """
    if order.status == "paid":
        result = await session.execute(select(Licence).where(Licence.order_id == order.id))
        existing = result.scalars().first()
        if existing:
            return existing  # idempotent: providers retry webhooks

    plan_id = (order.meta or {}).get("plan_id")
    tier_key = (order.meta or {}).get("tier", "personal")
    plan = await session.get(FloorPlan, uuid.UUID(plan_id)) if plan_id else None
    if plan is None:
        raise NotFoundError("Floor plan", plan_id)

    tier = await tier_config(session, tier_key)

    order.status = "paid"
    order.payment_provider = provider
    order.payment_reference = payment_reference
    order.paid_at = datetime.now(UTC)

    licence = Licence(
        licence_code=f"IND-LIC-{secrets.token_hex(3).upper()}",
        order_id=order.id,
        plan_id=plan.id,
        tier=tier.key,
        buyer_name=order.buyer_name,
        buyer_email=order.buyer_email,
        user_id=order.user_id,
        amount_paid=order.total,
        issued_at=datetime.now(UTC),
        updates_until=datetime.now(UTC) + timedelta(days=30 * (tier.update_months or 6)),
    )
    session.add(licence)

    plan.sales = (plan.sales or 0) + 1
    await session.flush()

    await emit(
        session,
        Event.ORDER_PAID,
        entity_type="order",
        entity_id=order.id,
        payload={"number": order.number, "total": float(order.total), "email": order.buyer_email},
    )
    await emit(
        session,
        Event.LICENCE_ISSUED,
        entity_type="licence",
        entity_id=licence.id,
        payload={
            "licence_code": licence.licence_code,
            "plan_slug": plan.slug,
            "plan_name": plan.name,
            "tier": licence.tier,
            "name": licence.buyer_name,
            "email": licence.buyer_email,
        },
    )
    return licence


async def active_licence(
    session: AsyncSession,
    *,
    plan_id: uuid.UUID,
    email: str | None = None,
    user_id: uuid.UUID | None = None,
    licence_code: str | None = None,
) -> Licence | None:
    """Find a live entitlement. This is the check that actually gates files."""
    query = select(Licence).where(Licence.plan_id == plan_id, Licence.revoked_at.is_(None))

    if licence_code:
        query = query.where(Licence.licence_code == licence_code)
    elif user_id:
        query = query.where(Licence.user_id == user_id)
    elif email:
        query = query.where(Licence.buyer_email == email.strip().lower())
    else:
        return None

    result = await session.execute(query.order_by(Licence.issued_at.desc()).limit(1))
    licence = result.scalars().first()

    return licence if licence and licence.is_active else None


async def issue_download_grant(
    session: AsyncSession,
    licence: Licence,
    file_format: str,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> dict[str, Any]:
    """Mint a single-use, short-lived, audited download token.

    Recording the grant is what makes leak tracing possible later: it says which
    licence fetched which file, when, and from where.
    """
    if not licence.is_active:
        raise PermissionDeniedError("This licence is no longer active.")

    result = await session.execute(
        select(PlanFile).where(
            PlanFile.plan_id == licence.plan_id, PlanFile.file_format == file_format.upper()
        )
    )
    plan_file = result.scalar_one_or_none()
    if plan_file is None:
        raise NotFoundError("File", file_format)

    tier = await tier_config(session, licence.tier)
    # Editable source files are gated on the tier, not just on owning a licence.
    editable = {"DXF", "RVT"}
    if file_format.upper() in editable and not tier.includes_source_files:
        raise PermissionDeniedError(
            f"The {tier.name} licence does not include {file_format.upper()} source files."
        )

    token = create_download_token(licence.id, licence.plan_id, file_format.upper())
    payload = decode_token(token, "download")
    expires_at = datetime.fromtimestamp(payload["exp"], tz=UTC)

    grant = DownloadGrant(
        licence_id=licence.id,
        plan_file_id=plan_file.id,
        file_format=file_format.upper(),
        token_jti=payload["jti"],
        expires_at=expires_at,
        ip_address=ip_address,
        user_agent=(user_agent or "")[:400] or None,
    )
    session.add(grant)

    licence.download_count = (licence.download_count or 0) + 1
    licence.last_downloaded_at = datetime.now(UTC)
    await session.flush()

    await emit(
        session,
        Event.DOWNLOAD_GRANTED,
        entity_type="licence",
        entity_id=licence.id,
        payload={
            "licence_code": licence.licence_code,
            "format": file_format.upper(),
            "ip": ip_address,
        },
    )

    return {
        "url": f"{settings.api_prefix}/floor-plans/download/{token}",
        "expires_at": expires_at.isoformat(),
        "expires_in": settings.download_token_ttl_seconds,
        "format": file_format.upper(),
    }


async def consume_grant(session: AsyncSession, token: str) -> tuple[DownloadGrant, PlanFile]:
    """Validate and burn a download token.

    Four independent checks, because any one of them alone is bypassable:
    token signature, grant row exists, grant unused and unexpired, licence still
    active.
    """
    payload = decode_token(token, "download")

    result = await session.execute(
        select(DownloadGrant).where(DownloadGrant.token_jti == payload["jti"])
    )
    grant = result.scalar_one_or_none()
    if grant is None:
        raise PermissionDeniedError("This download link is not valid.")
    if not grant.is_usable:
        raise PermissionDeniedError("This download link has already been used or has expired.")

    licence = await session.get(Licence, grant.licence_id)
    if licence is None or not licence.is_active:
        raise PermissionDeniedError("The licence for this file is no longer active.")

    plan_file = await session.get(PlanFile, grant.plan_file_id) if grant.plan_file_id else None
    if plan_file is None:
        raise NotFoundError("File")

    grant.consumed_at = datetime.now(UTC)
    await session.flush()
    return grant, plan_file


async def revoke_licence(
    session: AsyncSession, licence: Licence, reason: str, actor_id: uuid.UUID | None = None
) -> Licence:
    licence.revoked_at = datetime.now(UTC)
    licence.revoked_reason = reason
    await session.flush()
    await emit(
        session,
        Event.LICENCE_REVOKED,
        entity_type="licence",
        entity_id=licence.id,
        payload={"licence_code": licence.licence_code, "reason": reason},
        actor_id=actor_id,
    )
    return licence


async def submit_review(
    session: AsyncSession,
    *,
    plan: FloorPlan,
    rating: int,
    author_name: str,
    author_email: str,
    title: str | None = None,
    body: str | None = None,
) -> PlanReview:
    """Only a licence holder may review — that is what makes ratings meaningful."""
    if not 1 <= rating <= 5:
        raise BusinessRuleError("Rating must be between 1 and 5.")

    licence = await active_licence(session, plan_id=plan.id, email=author_email)
    if licence is None:
        raise PermissionDeniedError("Only licence holders can review this plan.")

    existing = await session.execute(
        select(PlanReview).where(
            PlanReview.plan_id == plan.id, PlanReview.author_email == author_email.strip().lower()
        )
    )
    if existing.scalar_one_or_none() is not None:
        raise BusinessRuleError("You have already reviewed this plan.")

    review = PlanReview(
        plan_id=plan.id,
        licence_id=licence.id,
        author_name=author_name,
        author_email=author_email.strip().lower(),
        rating=rating,
        title=title,
        body=body,
    )
    session.add(review)
    await session.flush()

    await emit(
        session,
        Event.REVIEW_SUBMITTED,
        entity_type="plan_review",
        entity_id=review.id,
        payload={"plan_slug": plan.slug, "rating": rating, "author": author_name},
    )
    return review


async def recalculate_rating(session: AsyncSession, plan: FloorPlan) -> FloorPlan:
    """Published rating reflects approved reviews only."""
    result = await session.execute(
        select(func.avg(PlanReview.rating), func.count(PlanReview.id)).where(
            PlanReview.plan_id == plan.id, PlanReview.is_approved.is_(True)
        )
    )
    average, count = result.one()
    plan.rating = round(float(average or 0), 2)
    plan.reviews = int(count or 0)
    await session.flush()
    return plan
