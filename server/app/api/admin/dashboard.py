"""Console dashboard: the cross-module numbers a manager opens the app for."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta

from fastapi import APIRouter
from sqlalchemy import func, select

from app.core.deps import CurrentUser, DbSession, require
from app.models.automation import Notification, WorkflowRun
from app.models.catalog import BlogPost, FloorPlan, Project, TurnkeyProject
from app.models.commerce import Licence, Order
from app.models.crm import Deal, JobApplication, Lead, Task
from app.models.enums import (
    ApplicationStage,
    DealStatus,
    InvoiceStatus,
    LeadStatus,
    PublishState,
    RunStatus,
)
from app.models.erp import Invoice

router = APIRouter(tags=["admin:dashboard"])


async def _count(session, query) -> int:
    result = await session.execute(query)
    return int(result.scalar() or 0)


@router.get("/dashboard", dependencies=[require("dashboard.read")])
async def dashboard(session: DbSession, actor: CurrentUser) -> dict:
    """One round trip for the whole overview screen.

    Deliberately a single endpoint rather than eight: the console renders these
    numbers together, and eight parallel requests is eight connections and eight
    chances to render a half-loaded dashboard.
    """
    now = datetime.now(UTC)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    week_ago = now - timedelta(days=7)

    # ---- CRM
    new_leads = await _count(
        session,
        select(func.count()).select_from(Lead).where(
            Lead.created_at >= week_ago, Lead.deleted_at.is_(None)
        ),
    )
    overdue_leads = await _count(
        session,
        select(func.count()).select_from(Lead).where(
            Lead.first_responded_at.is_(None),
            Lead.first_response_due_at < now,
            Lead.status.not_in([LeadStatus.CONVERTED, LeadStatus.UNQUALIFIED]),
            Lead.deleted_at.is_(None),
        ),
    )
    open_deals = await session.execute(
        select(func.count(), func.coalesce(func.sum(Deal.value), 0)).where(
            Deal.status == DealStatus.OPEN, Deal.deleted_at.is_(None)
        )
    )
    deal_count, pipeline_value = open_deals.one()
    won_value = await _count(
        session,
        select(func.coalesce(func.sum(Deal.value), 0)).where(
            Deal.status == DealStatus.WON, Deal.closed_at >= month_start
        ),
    )

    # ---- money
    outstanding = await _count(
        session,
        select(func.coalesce(func.sum(Invoice.total - Invoice.amount_paid), 0)).where(
            Invoice.status.in_(
                [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.OVERDUE]
            ),
            Invoice.deleted_at.is_(None),
        ),
    )
    overdue_invoices = await _count(
        session,
        select(func.count()).select_from(Invoice).where(
            Invoice.due_date < date.today(),
            Invoice.status.in_([InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID]),
            Invoice.deleted_at.is_(None),
        ),
    )

    # ---- marketplace
    revenue = await _count(
        session,
        select(func.coalesce(func.sum(Order.total), 0)).where(Order.paid_at >= month_start),
    )
    licences = await _count(
        session, select(func.count()).select_from(Licence).where(Licence.revoked_at.is_(None))
    )

    # ---- work queues
    my_tasks = await _count(
        session,
        select(func.count()).select_from(Task).where(
            Task.assignee_id == actor.id, Task.completed_at.is_(None)
        ),
    )
    overdue_tasks = await _count(
        session,
        select(func.count()).select_from(Task).where(
            Task.assignee_id == actor.id, Task.completed_at.is_(None), Task.due_at < now
        ),
    )
    unread = await _count(
        session,
        select(func.count()).select_from(Notification).where(
            Notification.user_id == actor.id, Notification.read_at.is_(None)
        ),
    )
    applications = await _count(
        session,
        select(func.count()).select_from(JobApplication).where(
            JobApplication.stage.in_([ApplicationStage.RECEIVED, ApplicationStage.SCREENING])
        ),
    )

    # ---- content and automation health
    drafts = {}
    for label, model in (
        ("projects", Project),
        ("turnkey", TurnkeyProject),
        ("plans", FloorPlan),
        ("journal", BlogPost),
    ):
        drafts[label] = await _count(
            session,
            select(func.count()).select_from(model).where(
                model.state != PublishState.PUBLISHED, model.deleted_at.is_(None)
            ),
        )

    failed_runs = await _count(
        session,
        select(func.count()).select_from(WorkflowRun).where(
            WorkflowRun.status == RunStatus.FAILED, WorkflowRun.created_at >= week_ago
        ),
    )

    return {
        "crm": {
            "newLeads7d": new_leads,
            "overdueLeads": overdue_leads,
            "openDeals": int(deal_count or 0),
            "pipelineValue": float(pipeline_value or 0),
            "wonValueThisMonth": float(won_value),
        },
        "finance": {
            "outstandingReceivables": float(outstanding),
            "overdueInvoices": overdue_invoices,
        },
        "marketplace": {
            "revenueThisMonth": float(revenue),
            "activeLicences": licences,
        },
        "queues": {
            "myOpenTasks": my_tasks,
            "myOverdueTasks": overdue_tasks,
            "unreadNotifications": unread,
            "applicationsToScreen": applications,
        },
        "content": {"drafts": drafts},
        "automation": {"failedRuns7d": failed_runs},
    }
