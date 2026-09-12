"""Marketplace console: orders, licences, reviews, tiers, plan files."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Response, status
from sqlalchemy import func, select

from app.core.deps import CurrentUser, DbSession, Pagination, require
from app.core.errors import NotFoundError
from app.models.catalog import FloorPlan, PlanFile
from app.models.commerce import DownloadGrant, Licence, LicenceTierConfig, Order, PlanReview
from app.schemas.commerce import (
    DownloadGrantOut,
    LicenceOut,
    LicenceTierIn,
    LicenceTierOut,
    OrderOut,
    PlanFileIn,
    PlanFileOut,
    ReviewModeration,
    ReviewOut,
    RevokeRequest,
    SalesSummary,
)
from app.services import commerce as svc

router = APIRouter(tags=["admin:commerce"])


# -------------------------------------------------------------------- orders
@router.get("/orders", response_model=list[OrderOut], dependencies=[require("commerce.read")])
async def list_orders(
    session: DbSession,
    page: Pagination,
    order_status: str | None = None,
    email: str | None = None,
) -> list[OrderOut]:
    query = select(Order)
    if order_status:
        query = query.where(Order.status == order_status)
    if email:
        query = query.where(Order.buyer_email == email.lower())

    result = await session.execute(
        query.order_by(Order.created_at.desc()).offset(page.offset).limit(page.page_size)
    )
    return [OrderOut.model_validate(row) for row in result.scalars().unique().all()]


@router.get(
    "/orders/{order_id}", response_model=OrderOut, dependencies=[require("commerce.read")]
)
async def get_order(session: DbSession, order_id: uuid.UUID) -> OrderOut:
    order = await session.get(Order, order_id)
    if order is None:
        raise NotFoundError("Order", order_id)
    return OrderOut.model_validate(order)


# ------------------------------------------------------------------ licences
@router.get("/licences", response_model=list[LicenceOut], dependencies=[require("commerce.read")])
async def list_licences(
    session: DbSession,
    page: Pagination,
    plan_id: uuid.UUID | None = None,
    email: str | None = None,
    active_only: bool = False,
) -> list[LicenceOut]:
    query = select(Licence)
    if plan_id:
        query = query.where(Licence.plan_id == plan_id)
    if email:
        query = query.where(Licence.buyer_email == email.lower())
    if active_only:
        query = query.where(Licence.revoked_at.is_(None))

    result = await session.execute(
        query.order_by(Licence.issued_at.desc()).offset(page.offset).limit(page.page_size)
    )
    return [LicenceOut.model_validate(row) for row in result.scalars().unique().all()]


@router.post(
    "/licences/{licence_id}/revoke",
    response_model=LicenceOut,
    dependencies=[require("commerce.licence.write")],
)
async def revoke_licence(
    session: DbSession, licence_id: uuid.UUID, payload: RevokeRequest, actor: CurrentUser
) -> LicenceOut:
    """Revocation is immediate.

    Every download re-checks the licence row, so revoking here ends access on
    the next request rather than at some cache expiry.
    """
    licence = await session.get(Licence, licence_id)
    if licence is None:
        raise NotFoundError("Licence", licence_id)

    revoked = await svc.revoke_licence(session, licence, payload.reason, actor_id=actor.id)
    return LicenceOut.model_validate(revoked)


@router.get(
    "/licences/{licence_id}/downloads",
    response_model=list[DownloadGrantOut],
    dependencies=[require("commerce.read")],
)
async def licence_downloads(
    session: DbSession, licence_id: uuid.UUID
) -> list[DownloadGrantOut]:
    """The audit trail: which file, when, from which address."""
    result = await session.execute(
        select(DownloadGrant)
        .where(DownloadGrant.licence_id == licence_id)
        .order_by(DownloadGrant.created_at.desc())
    )
    return [DownloadGrantOut.model_validate(row) for row in result.scalars().all()]


# ------------------------------------------------------------------- reviews
@router.get("/reviews", response_model=list[ReviewOut], dependencies=[require("commerce.read")])
async def list_reviews(
    session: DbSession, page: Pagination, pending_only: bool = True
) -> list[ReviewOut]:
    query = select(PlanReview)
    if pending_only:
        query = query.where(PlanReview.is_approved.is_(False), PlanReview.moderated_at.is_(None))
    result = await session.execute(
        query.order_by(PlanReview.created_at.desc()).offset(page.offset).limit(page.page_size)
    )
    return [ReviewOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/reviews/{review_id}/moderate",
    response_model=ReviewOut,
    dependencies=[require("commerce.review.moderate")],
)
async def moderate_review(
    session: DbSession, review_id: uuid.UUID, payload: ReviewModeration, actor: CurrentUser
) -> ReviewOut:
    review = await session.get(PlanReview, review_id)
    if review is None:
        raise NotFoundError("Review", review_id)

    review.is_approved = payload.approve
    review.moderated_by_id = actor.id
    review.moderated_at = datetime.now(UTC)
    await session.flush()

    plan = await session.get(FloorPlan, review.plan_id)
    if plan is not None:
        # The published rating counts approved reviews only, so it has to be
        # recomputed on both approve and un-approve.
        await svc.recalculate_rating(session, plan)

    return ReviewOut.model_validate(review)


# --------------------------------------------------------------------- tiers
@router.get(
    "/licence-tiers", response_model=list[LicenceTierOut], dependencies=[require("commerce.read")]
)
async def list_tiers(session: DbSession) -> list[LicenceTierOut]:
    result = await session.execute(
        select(LicenceTierConfig).order_by(LicenceTierConfig.position)
    )
    return [LicenceTierOut.model_validate(row) for row in result.scalars().all()]


@router.put(
    "/licence-tiers/{key}",
    response_model=LicenceTierOut,
    dependencies=[require("commerce.tier.write")],
)
async def upsert_tier(session: DbSession, key: str, payload: LicenceTierIn) -> LicenceTierOut:
    """Pricing lives in the database, so a price change is not a deploy."""
    result = await session.execute(select(LicenceTierConfig).where(LicenceTierConfig.key == key))
    tier = result.scalar_one_or_none()

    if tier is None:
        tier = LicenceTierConfig(key=key)
        session.add(tier)

    for field, value in payload.model_dump(exclude={"key"}).items():
        setattr(tier, field, value)

    await session.flush()
    return LicenceTierOut.model_validate(tier)


# ---------------------------------------------------------------- plan files
@router.get(
    "/plans/{plan_id}/files",
    response_model=list[PlanFileOut],
    dependencies=[require("commerce.read")],
)
async def list_plan_files(session: DbSession, plan_id: uuid.UUID) -> list[PlanFileOut]:
    result = await session.execute(select(PlanFile).where(PlanFile.plan_id == plan_id))
    return [PlanFileOut.model_validate(row) for row in result.scalars().all()]


@router.put(
    "/plans/{plan_id}/files",
    response_model=PlanFileOut,
    dependencies=[require("commerce.plan.write")],
)
async def attach_plan_file(
    session: DbSession, plan_id: uuid.UUID, payload: PlanFileIn
) -> PlanFileOut:
    """Attach or replace the artefact for one format.

    The media asset referenced here should be an upload marked `is_protected`,
    which keeps the bytes out of the statically served tree.
    """
    plan = await session.get(FloorPlan, plan_id)
    if plan is None:
        raise NotFoundError("Floor plan", plan_id)

    result = await session.execute(
        select(PlanFile).where(
            PlanFile.plan_id == plan_id, PlanFile.file_format == payload.file_format.upper()
        )
    )
    plan_file = result.scalar_one_or_none()

    if plan_file is None:
        plan_file = PlanFile(plan_id=plan_id, file_format=payload.file_format.upper())
        session.add(plan_file)

    plan_file.media_id = payload.media_id
    plan_file.size_label = payload.size_label
    plan_file.description = payload.description

    await session.flush()
    return PlanFileOut.model_validate(plan_file)


@router.delete(
    "/plan-files/{file_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[require("commerce.plan.write")],
)
async def detach_plan_file(session: DbSession, file_id: uuid.UUID) -> Response:
    plan_file = await session.get(PlanFile, file_id)
    if plan_file is None:
        raise NotFoundError("Plan file", file_id)
    await session.delete(plan_file)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ------------------------------------------------------------------ reporting
@router.get(
    "/sales/summary", response_model=SalesSummary, dependencies=[require("commerce.read")]
)
async def sales_summary(session: DbSession, days: int = 30) -> SalesSummary:
    since = datetime.now(UTC) - timedelta(days=days)

    orders_total = await session.execute(
        select(func.count()).select_from(Order).where(Order.created_at >= since)
    )
    orders_paid = await session.execute(
        select(func.count()).select_from(Order).where(Order.paid_at.is_not(None), Order.paid_at >= since)
    )
    revenue = await session.execute(
        select(func.coalesce(func.sum(Order.total), 0)).where(
            Order.paid_at.is_not(None), Order.paid_at >= since
        )
    )
    active = await session.execute(
        select(func.count()).select_from(Licence).where(Licence.revoked_at.is_(None))
    )
    revoked = await session.execute(
        select(func.count()).select_from(Licence).where(Licence.revoked_at.is_not(None))
    )
    downloads = await session.execute(
        select(func.count()).select_from(DownloadGrant).where(DownloadGrant.created_at >= since)
    )
    top = await session.execute(
        select(FloorPlan.name, FloorPlan.slug, FloorPlan.sales)
        .where(FloorPlan.sales > 0)
        .order_by(FloorPlan.sales.desc())
        .limit(10)
    )

    return SalesSummary(
        orders_total=int(orders_total.scalar() or 0),
        orders_paid=int(orders_paid.scalar() or 0),
        revenue=revenue.scalar() or 0,
        licences_active=int(active.scalar() or 0),
        licences_revoked=int(revoked.scalar() or 0),
        downloads=int(downloads.scalar() or 0),
        top_plans=[
            {"name": name, "slug": slug, "sales": sales} for name, slug, sales in top.all()
        ],
    )
