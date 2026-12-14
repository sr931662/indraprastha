"""The console's command centre: everything the overview screen draws, in one call.

Separate from `/dashboard` (which stays as it is for existing callers) because it
answers a different question — not "what are the finance numbers" but "what is
the state of the studio's work, and what needs doing next".

Every section is gated on the caller's own permissions: an editor without CRM
access gets no enquiry figures and no lead activity, rather than a 403 for the
whole screen. Nothing here is estimated or padded — an empty studio returns
zeros and empty lists, and the console shows empty states for them.
"""

from __future__ import annotations

from collections import Counter
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import APIRouter
from sqlalchemy import func, select

from app.core.deps import CurrentUser, DbSession, require
from app.core.types import as_utc
from app.models.auth import AuditLog
from app.models.catalog import Project, Testimonial, TurnkeyProject
from app.models.cms import ContentRevision
from app.models.crm import Lead
from app.models.enums import ClientAuthorization, LeadStatus, PublishState, TurnkeyStatus
from app.services.cms import PUBLISHABLE_TYPES
from app.services.project_quality import completeness

router = APIRouter(tags=["admin:overview"])

WEEKS = 12
INCOMPLETE_BELOW = 75

# Which permission lets a user see activity on each kind of record.
ACTIVITY_PERMISSION: dict[str, str] = {
    **dict.fromkeys(PUBLISHABLE_TYPES, "cms.read"),
    "media": "cms.read",
    "setting": "cms.read",
    "lead": "crm.lead.read",
    "deal": "crm.deal.read",
    "task": "crm.task.read",
    "user": "auth.user.read",
}


def _week_start(moment: datetime) -> datetime:
    moment = as_utc(moment)
    day = moment - timedelta(days=moment.weekday())
    return day.replace(hour=0, minute=0, second=0, microsecond=0)


def _weekly(moments: list[datetime], now: datetime) -> list[dict[str, Any]]:
    """Counts per ISO week, oldest first, including empty weeks."""
    current = _week_start(now)
    starts = [current - timedelta(weeks=offset) for offset in range(WEEKS - 1, -1, -1)]
    counts = Counter(_week_start(m) for m in moments)
    return [{"week": start.date().isoformat(), "count": counts.get(start, 0)} for start in starts]


def _streak(moments: list[datetime], now: datetime) -> int:
    """Consecutive weeks with at least one publication, ending this week or last.

    The current week counts as a grace period: a streak is not broken on a
    Monday morning just because nothing has been published yet.
    """
    weeks = {_week_start(m) for m in moments}
    cursor = _week_start(now)
    if cursor not in weeks:
        cursor -= timedelta(weeks=1)
    streak = 0
    while cursor in weeks:
        streak += 1
        cursor -= timedelta(weeks=1)
    return streak


def _project_card(project: Project) -> dict[str, Any]:
    return {
        "id": str(project.id),
        "title": project.name,
        "state": project.state,
        "updatedAt": project.updated_at.isoformat() if project.updated_at else None,
        "cover": project.cover_url,
    }


@router.get("/overview", dependencies=[require("dashboard.read")])
async def overview(session: DbSession, actor: CurrentUser) -> dict[str, Any]:
    now = datetime.now(UTC)
    since = _week_start(now) - timedelta(weeks=WEEKS - 1)
    can = actor.has_permission
    result: dict[str, Any] = {"generatedAt": now.isoformat()}

    # ------------------------------------------------------------ content
    if can("cms.read"):
        rows = await session.execute(select(Project).where(Project.deleted_at.is_(None)))
        projects = list(rows.scalars().unique().all())
        published = [p for p in projects if p.state == PublishState.PUBLISHED]
        scores = {p.id: completeness(p) for p in projects}

        developments = await session.execute(
            select(func.count())
            .select_from(TurnkeyProject)
            .where(
                TurnkeyProject.deleted_at.is_(None),
                TurnkeyProject.state == PublishState.PUBLISHED,
                TurnkeyProject.status != TurnkeyStatus.SOLD_OUT,
            )
        )
        testimonials = await session.execute(
            select(func.count())
            .select_from(Testimonial)
            .where(
                Testimonial.deleted_at.is_(None),
                Testimonial.state == PublishState.PUBLISHED,
                Testimonial.permission_confirmed.is_(True),
            )
        )

        publications = await session.execute(
            select(
                ContentRevision.created_at,
                ContentRevision.author_id,
                ContentRevision.entity_type,
                ContentRevision.entity_id,
            ).where(
                ContentRevision.change_summary == "Published",
                ContentRevision.created_at >= now - timedelta(weeks=52),
            )
        )
        publication_rows = publications.all()

        mine = await session.execute(
            select(func.count(func.distinct(ContentRevision.entity_id))).where(
                ContentRevision.change_summary == "Published",
                ContentRevision.entity_type == "project",
                ContentRevision.author_id == actor.id,
            )
        )

        types = Counter((p.type or "Unspecified") for p in projects)
        approved_galleries = [
            p
            for p in projects
            if p.media_approved and len([g for g in (p.gallery or []) if g]) >= 3
        ]
        media_waiting = [
            p for p in projects if not p.media_approved and ((p.gallery or []) or p.video_url)
        ]
        quality = (
            round(sum(scores[p.id]["score"] for p in published) / len(published))
            if published
            else None
        )

        result["content"] = {
            "projects": {
                "total": len(projects),
                "published": len(published),
                "ongoing": sum(1 for p in projects if p.status == "ongoing"),
                "draft": sum(1 for p in projects if p.state == PublishState.DRAFT),
                "inReview": sum(1 for p in projects if p.state == PublishState.IN_REVIEW),
                "scheduled": sum(1 for p in projects if p.state == PublishState.SCHEDULED),
                "awaitingClient": sum(
                    1 for p in projects if p.client_authorization == ClientAuthorization.REQUESTED
                ),
            },
            "activeDevelopments": int(developments.scalar() or 0),
            "publishedTestimonials": int(testimonials.scalar() or 0),
            "publicationsByWeek": _weekly(
                [r.created_at for r in publication_rows if as_utc(r.created_at) >= since], now
            ),
            "categories": [{"label": k, "count": v} for k, v in types.most_common()],
            "averageCompleteness": quality,
        }

        result["pending"] = {
            "inReview": [_project_card(p) for p in projects if p.state == PublishState.IN_REVIEW][
                :6
            ],
            "incomplete": sorted(
                (
                    {**_project_card(p), **scores[p.id]}
                    for p in projects
                    if scores[p.id]["score"] < INCOMPLETE_BELOW
                ),
                key=lambda row: row["score"],
            )[:6],
            "mediaAwaitingApproval": [_project_card(p) for p in media_waiting][:6],
            "drafts": sorted(
                (_project_card(p) for p in projects if p.state == PublishState.DRAFT),
                key=lambda row: row["updatedAt"] or "",
                reverse=True,
            )[:6],
        }

        moments = [r.created_at for r in publication_rows]
        my_moments = [r.created_at for r in publication_rows if r.author_id == actor.id]
        result["achievements"] = {
            "myPublishedProjects": int(mine.scalar() or 0),
            "studioPublishedProjects": len(published),
            "approvedGalleries": len(approved_galleries),
            "studioStreakWeeks": _streak(moments, now),
            "myStreakWeeks": _streak(my_moments, now),
            "averageCompleteness": quality,
            "publishedProjectsScored": len(published),
        }

    # --------------------------------------------------------- enquiries
    if can("crm.lead.read"):
        leads = await session.execute(
            select(Lead.created_at, Lead.status, Lead.first_responded_at).where(
                Lead.deleted_at.is_(None)
            )
        )
        lead_rows = leads.all()
        statuses = Counter(r.status for r in lead_rows)
        result["enquiries"] = {
            "total": len(lead_rows),
            "pending": sum(
                1
                for r in lead_rows
                if r.status == LeadStatus.NEW
                or (r.first_responded_at is None and r.status == LeadStatus.CONTACTED)
            ),
            "byStatus": {status.value: statuses.get(status.value, 0) for status in LeadStatus},
            "byWeek": _weekly(
                [r.created_at for r in lead_rows if as_utc(r.created_at) >= since], now
            ),
        }

    # ---------------------------------------------------------- activity
    visible = [t for t, perm in ACTIVITY_PERMISSION.items() if can(perm)]
    if visible:
        activity = await session.execute(
            select(AuditLog)
            .where(AuditLog.entity_type.in_(visible))
            .order_by(AuditLog.created_at.desc())
            .limit(14)
        )
        result["activity"] = [
            {
                "id": str(row.id),
                "actor": row.actor_label,
                "action": row.action,
                "entityType": row.entity_type,
                "entityId": row.entity_id,
                "summary": row.summary,
                "at": row.created_at.isoformat() if row.created_at else None,
            }
            for row in activity.scalars().all()
        ]

    return result
