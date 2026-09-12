"""Floor-plan marketplace: browsing, licensing and protected downloads.

The rule this module exists to enforce: **a locked plan's protected content
never leaves the server.** Redaction happens in `FloorPlanPublic.from_model`
before serialisation, so there is no payload a determined client could inspect,
un-hide with CSS, or reconstruct from a network trace.

Entitlement is re-derived from the database on every single request. The
`Licence` object the browser caches in localStorage is a UI convenience and is
never accepted as proof of anything.
"""

from __future__ import annotations

import hmac
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Query, Response
from fastapi.responses import FileResponse
from sqlalchemy import select

from app.core.config import settings
from app.core.deps import ClientIp, DbSession, OptionalUser, UserAgent
from app.core.errors import BusinessRuleError, NotFoundError, PermissionDeniedError
from app.core.security import TokenError, sign_payload
from app.models.catalog import FloorPlan
from app.models.cms import MediaAsset
from app.models.commerce import LicenceTierConfig, Order, PlanReview
from app.models.enums import PublishState
from app.schemas.commerce import PaymentWebhook
from app.schemas.public import (
    CheckoutPayload,
    DownloadGrantResponse,
    FloorPlanCard,
    FloorPlanPublic,
    LicenceSummary,
    LicenceTierPublic,
    PlanFilePublic,
    QuoteResponse,
    ReviewPayload,
)
from app.services import catalog as catalog_svc
from app.services import commerce as svc

router = APIRouter(prefix="/floor-plans", tags=["marketplace"])

Multi = Annotated[list[str], Query()]


async def _plan(session: DbSession, slug: str) -> FloorPlan:
    result = await session.execute(
        select(FloorPlan).where(
            FloorPlan.slug == slug,
            FloorPlan.state == PublishState.PUBLISHED,
            FloorPlan.deleted_at.is_(None),
        )
    )
    plan = result.unique().scalar_one_or_none()
    if plan is None:
        raise NotFoundError("Floor plan", slug)
    return plan


@router.get("", response_model=list[FloorPlanCard])
async def list_plans(
    session: DbSession,
    q: str | None = None,
    category: str | None = None,
    infrastructure: Multi = [],
    flooring: Multi = [],
    formats: Multi = [],
    style: Multi = [],
    bedrooms: Multi = [],
    floors: Multi = [],
    minArea: int | None = None,
    maxArea: int | None = None,
    maxPrice: float | None = None,
    sort: str = "popular",
) -> list[FloorPlanCard]:
    """Listing payload.

    `FloorPlanCard` has no `rooms` field at all, so a listing response cannot
    disclose a plan's programme however it is queried.
    """
    rows = await catalog_svc.list_plans(
        session,
        q=q,
        category=category,
        infrastructure=infrastructure,
        flooring=flooring,
        formats=formats,
        style=style,
        bedrooms=bedrooms,
        floors=floors,
        minArea=minArea,
        maxArea=maxArea,
        maxPrice=maxPrice,
        sort=sort,
    )
    return [FloorPlanCard.from_model(row) for row in rows]


@router.get("/tiers", response_model=list[LicenceTierPublic])
async def list_tiers(session: DbSession) -> list[LicenceTierPublic]:
    result = await session.execute(
        select(LicenceTierConfig).order_by(LicenceTierConfig.position)
    )
    return [LicenceTierPublic.from_model(tier) for tier in result.scalars().all()]


@router.get("/{slug}", response_model=FloorPlanPublic)
async def get_plan(
    session: DbSession,
    slug: str,
    user: OptionalUser,
    licenceId: str | None = None,
    email: str | None = None,
) -> FloorPlanPublic:
    """Plan detail, redacted unless the caller proves an active licence.

    `licenceId` and `email` are *claims*, not credentials — they are looked up,
    and a mismatch simply yields the locked payload. There is no code path where
    supplying an unknown licence code unlocks anything.
    """
    plan = await _plan(session, slug)

    licence = await svc.active_licence(
        session,
        plan_id=plan.id,
        licence_code=licenceId,
        email=email,
        user_id=user.id if user else None,
    )
    if licence is not None:
        licence.plan = plan  # so LicenceSummary can read the slug

    return FloorPlanPublic.from_model(plan, locked=licence is None, licence=licence)


@router.get("/{slug}/files", response_model=list[PlanFilePublic])
async def list_files(session: DbSession, slug: str) -> list[PlanFilePublic]:
    """What is in the package — names and sizes only, never a link."""
    plan = await _plan(session, slug)
    return [
        PlanFilePublic.model_validate(
            {
                "format": item.file_format,
                "sizeLabel": item.size_label,
                "description": item.description,
            }
        )
        for item in sorted(plan.files, key=lambda f: f.file_format)
    ]


@router.get("/{slug}/quote", response_model=QuoteResponse)
async def get_quote(session: DbSession, slug: str, tier: str = "personal") -> QuoteResponse:
    plan = await _plan(session, slug)
    return QuoteResponse.model_validate(await svc.quote(session, plan, tier))


@router.post("/purchase", response_model=LicenceSummary, status_code=201)
async def purchase(
    session: DbSession,
    payload: CheckoutPayload,
    user: OptionalUser,
    ip: ClientIp,
) -> LicenceSummary:
    """Create an order and — outside production — settle it immediately.

    In production the licence is issued only by `/floor-plans/payment-callback`
    after the provider's signature is verified. Auto-settling here would mean an
    unauthenticated POST could mint entitlements.
    """
    plan = await _plan(session, payload.plan_id)

    order = await svc.create_order(
        session,
        plan=plan,
        tier_key=payload.tier,
        buyer_name=payload.name,
        buyer_email=payload.email,
        buyer_phone=payload.phone,
        user_id=user.id if user else None,
        ip_address=ip,
    )

    if settings.environment == "production":
        raise BusinessRuleError(
            "Payment is required. Complete checkout with the payment provider "
            f"for order {order.number}."
        )

    licence = await svc.confirm_payment(
        session, order, provider="sandbox", payment_reference=f"sandbox-{order.number}"
    )
    licence.plan = plan
    return LicenceSummary.from_model(licence)


@router.post("/payment-callback", response_model=LicenceSummary)
async def payment_callback(session: DbSession, payload: PaymentWebhook) -> LicenceSummary:
    """Provider webhook — the only production path that issues a licence.

    The signature is checked with `hmac.compare_digest` before the order is
    touched, and `confirm_payment` is idempotent because providers retry.
    """
    expected = sign_payload(f"{payload.order_number}:{payload.payment_reference}:{payload.status}")
    if not hmac.compare_digest(expected, payload.signature):
        raise PermissionDeniedError("Invalid payment signature.")

    if payload.status != "paid":
        raise BusinessRuleError(f"Payment status '{payload.status}' does not issue a licence.")

    result = await session.execute(select(Order).where(Order.number == payload.order_number))
    order = result.scalar_one_or_none()
    if order is None:
        raise NotFoundError("Order", payload.order_number)

    licence = await svc.confirm_payment(
        session,
        order,
        provider=payload.provider,
        payment_reference=payload.payment_reference,
    )
    licence.plan = await session.get(FloorPlan, licence.plan_id)
    return LicenceSummary.from_model(licence)


@router.get("/{slug}/download", response_model=DownloadGrantResponse)
async def request_download(
    session: DbSession,
    slug: str,
    licenceId: str,
    email: str,
    ip: ClientIp,
    agent: UserAgent,
    user: OptionalUser,
    format: str = "PDF",
) -> DownloadGrantResponse:
    """Exchange a verified licence for a single-use, expiring download token.

    This returns a *token*, not a file. The token is minted only after the
    licence is re-checked in the database, is good for one use within
    `download_token_ttl_seconds`, and is recorded so a leaked file can be traced
    back to the licence that fetched it.
    """
    plan = await _plan(session, slug)

    licence = await svc.active_licence(
        session,
        plan_id=plan.id,
        licence_code=licenceId,
        email=email,
        user_id=user.id if user else None,
    )
    if licence is None:
        raise PermissionDeniedError("No active licence for this plan.")

    # Belt and braces: a licence code is only accepted alongside the email it
    # was issued to, so a leaked code alone is not enough.
    if licence.buyer_email.lower() != email.strip().lower():
        raise PermissionDeniedError("No active licence for this plan.")

    grant = await svc.issue_download_grant(
        session, licence, format, ip_address=ip, user_agent=agent
    )
    return DownloadGrantResponse.model_validate(grant)


@router.get("/download/{token}")
async def download(session: DbSession, token: str) -> Response:
    """Stream the file for a valid, unused grant, then burn the grant."""
    try:
        grant, plan_file = await svc.consume_grant(session, token)
    except TokenError as exc:
        raise PermissionDeniedError("This download link has expired.") from exc

    media = await session.get(MediaAsset, plan_file.media_id) if plan_file.media_id else None
    if media is None:
        raise NotFoundError("File")

    path = Path(media.storage_path)
    if not path.is_absolute():
        path = settings.media_root / path

    # The stored path is resolved against the media root and checked, so a
    # tampered database row cannot turn this into an arbitrary file read.
    try:
        resolved = path.resolve(strict=True)
        resolved.relative_to(settings.media_root.resolve())
    except (OSError, ValueError) as exc:
        raise NotFoundError("File") from exc

    return FileResponse(
        resolved,
        media_type=media.mime_type or "application/octet-stream",
        filename=media.original_filename,
        headers={
            # Licensed artefacts must never be cached by a shared proxy.
            "Cache-Control": "private, no-store",
            "X-Licence": str(grant.licence_id),
        },
    )


@router.post("/{slug}/reviews", status_code=201)
async def submit_review(session: DbSession, slug: str, payload: ReviewPayload) -> dict:
    plan = await _plan(session, slug)
    review = await svc.submit_review(
        session,
        plan=plan,
        rating=payload.rating,
        author_name=payload.name,
        author_email=payload.email,
        title=payload.title,
        body=payload.body,
    )
    return {
        "ok": True,
        "id": str(review.id),
        "detail": "Thank you — your review will appear once it has been moderated.",
    }


@router.get("/{slug}/reviews")
async def list_reviews(session: DbSession, slug: str) -> list[dict]:
    """Approved reviews only, with the reviewer's email withheld."""
    plan = await _plan(session, slug)
    result = await session.execute(
        select(PlanReview)
        .where(PlanReview.plan_id == plan.id, PlanReview.is_approved.is_(True))
        .order_by(PlanReview.created_at.desc())
    )
    return [
        {
            "id": str(review.id),
            "author": review.author_name,
            "rating": review.rating,
            "title": review.title,
            "body": review.body,
            "date": review.created_at.date().isoformat(),
        }
        for review in result.scalars().all()
    ]
