"""ERP console: engagements, budgets, BOQ, procurement, billing, inventory."""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime

from fastapi import APIRouter, Response, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.automation.events import Event, emit
from app.core.deps import CurrentUser, DbSession, Pagination, require
from app.core.errors import BusinessRuleError, NotFoundError
from app.models.enums import (
    DocumentStatus,
    InvoiceDirection,
    InvoiceStatus,
    StockMovementKind,
)
from app.models.erp import (
    BoqItem,
    BudgetLine,
    CostCode,
    Engagement,
    Expense,
    InventoryItem,
    Invoice,
    InvoiceLine,
    PurchaseOrder,
    PurchaseOrderLine,
    StockMovement,
    Timesheet,
    Vendor,
)
from app.schemas.erp import (
    AgeingReport,
    ApprovalDecision,
    BoqItemCreate,
    BoqItemOut,
    BoqProgress,
    BudgetLineCreate,
    BudgetLineOut,
    BudgetLineUpdate,
    CostCodeCreate,
    CostCodeOut,
    EngagementCreate,
    EngagementOut,
    EngagementUpdate,
    ExpenseCreate,
    ExpenseOut,
    GoodsReceipt,
    InventoryItemCreate,
    InventoryItemOut,
    InvoiceCreate,
    InvoiceOut,
    PaymentIn,
    PaymentOut,
    PurchaseOrderCreate,
    PurchaseOrderOut,
    StatusChange,
    StockMovementIn,
    StockMovementOut,
    TimesheetCreate,
    TimesheetOut,
    VendorCreate,
    VendorOut,
    VendorUpdate,
)
from app.services import erp as svc

router = APIRouter(tags=["admin:erp"])


async def _get(session: DbSession, model, pk: uuid.UUID, label: str, *, options=()):
    entity = await session.get(model, pk, options=list(options) or None)
    if entity is None or getattr(entity, "deleted_at", None) is not None:
        raise NotFoundError(label, pk)
    return entity


# --------------------------------------------------------------- cost codes
@router.get("/cost-codes", response_model=list[CostCodeOut], dependencies=[require("erp.read")])
async def list_cost_codes(session: DbSession, category: str | None = None) -> list[CostCodeOut]:
    query = select(CostCode).where(CostCode.is_active.is_(True))
    if category:
        query = query.where(CostCode.category == category)
    result = await session.execute(query.order_by(CostCode.code))
    return [CostCodeOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/cost-codes",
    response_model=CostCodeOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("erp.write")],
)
async def create_cost_code(session: DbSession, payload: CostCodeCreate) -> CostCodeOut:
    code = CostCode(**payload.model_dump())
    session.add(code)
    await session.flush()
    return CostCodeOut.model_validate(code)


# ------------------------------------------------------------------ vendors
@router.get("/vendors", response_model=list[VendorOut], dependencies=[require("erp.read")])
async def list_vendors(
    session: DbSession, page: Pagination, category: str | None = None, q: str | None = None
) -> list[VendorOut]:
    query = select(Vendor).where(Vendor.deleted_at.is_(None))
    if category:
        query = query.where(Vendor.category == category)
    if q:
        query = query.where(Vendor.name.ilike(f"%{q}%"))
    result = await session.execute(
        query.order_by(Vendor.name).offset(page.offset).limit(page.page_size)
    )
    return [VendorOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/vendors",
    response_model=VendorOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("erp.vendor.write")],
)
async def create_vendor(session: DbSession, payload: VendorCreate) -> VendorOut:
    vendor = Vendor(
        code=await svc.next_number(session, Vendor, "VEN"), **payload.model_dump()
    )
    session.add(vendor)
    await session.flush()
    return VendorOut.model_validate(vendor)


@router.patch(
    "/vendors/{vendor_id}", response_model=VendorOut, dependencies=[require("erp.vendor.write")]
)
async def update_vendor(
    session: DbSession, vendor_id: uuid.UUID, payload: VendorUpdate
) -> VendorOut:
    vendor = await _get(session, Vendor, vendor_id, "Vendor")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(vendor, key, value)
    await session.flush()
    return VendorOut.model_validate(vendor)


# -------------------------------------------------------------- engagements
@router.get(
    "/engagements", response_model=list[EngagementOut], dependencies=[require("erp.read")]
)
async def list_engagements(
    session: DbSession, page: Pagination, engagement_status: str | None = None
) -> list[EngagementOut]:
    query = select(Engagement).where(Engagement.deleted_at.is_(None))
    if engagement_status:
        query = query.where(Engagement.status == engagement_status)
    result = await session.execute(
        query.order_by(Engagement.created_at.desc()).offset(page.offset).limit(page.page_size)
    )
    return [EngagementOut.model_validate(row) for row in result.scalars().unique().all()]


@router.post(
    "/engagements",
    response_model=EngagementOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("erp.write")],
)
async def create_engagement(
    session: DbSession, payload: EngagementCreate, actor: CurrentUser
) -> EngagementOut:
    engagement = Engagement(
        code=await svc.next_number(session, Engagement, "ENG"), **payload.model_dump()
    )
    session.add(engagement)
    await session.flush()

    await emit(
        session,
        Event.ENGAGEMENT_CREATED,
        entity_type="engagement",
        entity_id=engagement.id,
        payload={"code": engagement.code, "name": engagement.name},
        actor_id=actor.id,
    )
    return EngagementOut.model_validate(engagement)


@router.patch(
    "/engagements/{engagement_id}",
    response_model=EngagementOut,
    dependencies=[require("erp.write")],
)
async def update_engagement(
    session: DbSession, engagement_id: uuid.UUID, payload: EngagementUpdate
) -> EngagementOut:
    engagement = await _get(session, Engagement, engagement_id, "Engagement")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(engagement, key, value)
    await session.flush()
    return EngagementOut.model_validate(engagement)


@router.get("/engagements/{engagement_id}/financials", dependencies=[require("erp.read")])
async def engagement_financials(session: DbSession, engagement_id: uuid.UUID) -> dict:
    """Budget, commitment, actual and forecast for one engagement."""
    return await svc.engagement_financials(session, engagement_id)


# ------------------------------------------------------------------ budgets
@router.get(
    "/engagements/{engagement_id}/budget",
    response_model=list[BudgetLineOut],
    dependencies=[require("erp.read")],
)
async def list_budget(session: DbSession, engagement_id: uuid.UUID) -> list[BudgetLineOut]:
    result = await session.execute(
        select(BudgetLine).where(BudgetLine.engagement_id == engagement_id)
    )
    return [BudgetLineOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/engagements/{engagement_id}/budget",
    response_model=BudgetLineOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("erp.write")],
)
async def add_budget_line(
    session: DbSession, engagement_id: uuid.UUID, payload: BudgetLineCreate
) -> BudgetLineOut:
    await _get(session, Engagement, engagement_id, "Engagement")

    existing = await session.execute(
        select(BudgetLine).where(
            BudgetLine.engagement_id == engagement_id,
            BudgetLine.cost_code_id == payload.cost_code_id,
        )
    )
    if existing.scalar_one_or_none() is not None:
        raise BusinessRuleError("That cost code already has a budget line on this engagement.")

    line = BudgetLine(engagement_id=engagement_id, **payload.model_dump())
    session.add(line)
    await session.flush()
    return BudgetLineOut.model_validate(line)


@router.patch(
    "/budget-lines/{line_id}", response_model=BudgetLineOut, dependencies=[require("erp.write")]
)
async def update_budget_line(
    session: DbSession, line_id: uuid.UUID, payload: BudgetLineUpdate
) -> BudgetLineOut:
    line = await _get(session, BudgetLine, line_id, "Budget line")
    line.budgeted_amount = payload.budgeted_amount
    await session.flush()
    return BudgetLineOut.model_validate(line)


# ---------------------------------------------------------------------- BOQ
@router.get(
    "/engagements/{engagement_id}/boq",
    response_model=list[BoqItemOut],
    dependencies=[require("erp.read")],
)
async def list_boq(session: DbSession, engagement_id: uuid.UUID) -> list[BoqItemOut]:
    result = await session.execute(
        select(BoqItem)
        .where(BoqItem.engagement_id == engagement_id)
        .order_by(BoqItem.position, BoqItem.item_code)
    )
    return [BoqItemOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/engagements/{engagement_id}/boq",
    response_model=BoqItemOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("erp.write")],
)
async def add_boq_item(
    session: DbSession, engagement_id: uuid.UUID, payload: BoqItemCreate
) -> BoqItemOut:
    await _get(session, Engagement, engagement_id, "Engagement")
    item = BoqItem(engagement_id=engagement_id, **payload.model_dump())
    session.add(item)
    await session.flush()
    return BoqItemOut.model_validate(item)


@router.post(
    "/boq-items/{item_id}/progress",
    response_model=BoqItemOut,
    dependencies=[require("erp.write")],
)
async def record_progress(
    session: DbSession, item_id: uuid.UUID, payload: BoqProgress
) -> BoqItemOut:
    """Site progress against a BOQ line.

    Completion cannot exceed the ordered quantity — that is a measurement error,
    or a variation that needs its own line, and either way silently accepting it
    inflates the valuation.
    """
    item = await _get(session, BoqItem, item_id, "BOQ item")
    if payload.quantity_completed > item.quantity:
        raise BusinessRuleError(
            f"Completed quantity exceeds the BOQ quantity of {item.quantity} {item.unit}."
        )
    item.quantity_completed = payload.quantity_completed
    await session.flush()
    return BoqItemOut.model_validate(item)


# ------------------------------------------------------------- procurement
@router.get(
    "/purchase-orders",
    response_model=list[PurchaseOrderOut],
    dependencies=[require("erp.read")],
)
async def list_pos(
    session: DbSession,
    page: Pagination,
    po_status: DocumentStatus | None = None,
    engagement_id: uuid.UUID | None = None,
) -> list[PurchaseOrderOut]:
    query = select(PurchaseOrder).where(PurchaseOrder.deleted_at.is_(None))
    if po_status:
        query = query.where(PurchaseOrder.status == po_status)
    if engagement_id:
        query = query.where(PurchaseOrder.engagement_id == engagement_id)

    result = await session.execute(
        query.options(selectinload(PurchaseOrder.lines))
        .order_by(PurchaseOrder.created_at.desc())
        .offset(page.offset)
        .limit(page.page_size)
    )
    return [PurchaseOrderOut.model_validate(row) for row in result.scalars().unique().all()]


@router.post(
    "/purchase-orders",
    response_model=PurchaseOrderOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("erp.po.write")],
)
async def create_po(
    session: DbSession, payload: PurchaseOrderCreate, actor: CurrentUser
) -> PurchaseOrderOut:
    vendor = await _get(session, Vendor, payload.vendor_id, "Vendor")
    if vendor.is_blacklisted:
        raise BusinessRuleError(f"{vendor.name} is blacklisted and cannot be ordered from.")
    if not vendor.is_approved:
        raise BusinessRuleError(f"{vendor.name} has not been approved for procurement.")

    order = PurchaseOrder(
        number=await svc.next_number(session, PurchaseOrder, "PO"),
        vendor_id=payload.vendor_id,
        engagement_id=payload.engagement_id,
        order_date=payload.order_date or date.today(),
        expected_date=payload.expected_date,
        delivery_address=payload.delivery_address,
        terms=payload.terms,
        requested_by_id=actor.id,
    )
    order.lines = [PurchaseOrderLine(**line.model_dump()) for line in payload.lines]
    svc.recalculate_po(order)

    session.add(order)
    await session.flush()
    return PurchaseOrderOut.model_validate(order)


@router.post(
    "/purchase-orders/{order_id}/submit",
    response_model=PurchaseOrderOut,
    dependencies=[require("erp.po.write")],
)
async def submit_po(
    session: DbSession, order_id: uuid.UUID, actor: CurrentUser
) -> PurchaseOrderOut:
    order = await _get(
        session, PurchaseOrder, order_id, "Purchase order",
        options=(selectinload(PurchaseOrder.lines),),
    )
    return PurchaseOrderOut.model_validate(await svc.submit_po(session, order, actor_id=actor.id))


@router.post(
    "/purchase-orders/{order_id}/decision",
    response_model=PurchaseOrderOut,
    dependencies=[require("erp.po.approve")],
)
async def decide_po(
    session: DbSession, order_id: uuid.UUID, payload: ApprovalDecision, actor: CurrentUser
) -> PurchaseOrderOut:
    """Approve or reject.

    Approval is a separate permission from creation so the person who raises an
    order is not the person who authorises the spend.
    """
    order = await _get(
        session, PurchaseOrder, order_id, "Purchase order",
        options=(selectinload(PurchaseOrder.lines),),
    )
    if order.requested_by_id == actor.id and not actor.is_superuser:
        raise BusinessRuleError("You cannot approve a purchase order you raised.")

    if payload.approve:
        updated = await svc.approve_po(session, order, actor_id=actor.id)
    else:
        if not payload.reason:
            raise BusinessRuleError("A rejection needs a reason.")
        updated = await svc.reject_po(session, order, payload.reason, actor_id=actor.id)

    return PurchaseOrderOut.model_validate(updated)


@router.post(
    "/purchase-orders/{order_id}/receive",
    response_model=PurchaseOrderOut,
    dependencies=[require("erp.po.write")],
)
async def receive_goods(
    session: DbSession, order_id: uuid.UUID, payload: GoodsReceipt, actor: CurrentUser
) -> PurchaseOrderOut:
    """Book a delivery against a PO line and move the stock in one step."""
    order = await _get(
        session, PurchaseOrder, order_id, "Purchase order",
        options=(selectinload(PurchaseOrder.lines),),
    )
    if order.status != DocumentStatus.APPROVED:
        raise BusinessRuleError("Only an approved purchase order can receive goods.")

    line = next((item for item in order.lines if item.id == payload.line_id), None)
    if line is None:
        raise NotFoundError("Purchase order line", payload.line_id)

    outstanding = line.quantity - (line.quantity_received or 0)
    if payload.quantity > outstanding:
        raise BusinessRuleError(f"Only {outstanding} {line.unit} remain outstanding on that line.")

    line.quantity_received = (line.quantity_received or 0) + payload.quantity

    if line.item_id:
        movement = await svc.move_stock(
            session,
            item_id=line.item_id,
            quantity=payload.quantity,
            kind=StockMovementKind.RECEIPT,
            rate=line.rate,
            moved_on=payload.received_on or date.today(),
            engagement_id=order.engagement_id,
            reference=order.number,
            actor_id=actor.id,
        )
        movement.purchase_order_id = order.id

    await session.flush()
    return PurchaseOrderOut.model_validate(order)


# ------------------------------------------------------------------ billing
@router.get("/invoices", response_model=list[InvoiceOut], dependencies=[require("erp.read")])
async def list_invoices(
    session: DbSession,
    page: Pagination,
    direction: InvoiceDirection | None = None,
    invoice_status: InvoiceStatus | None = None,
    engagement_id: uuid.UUID | None = None,
) -> list[InvoiceOut]:
    query = select(Invoice).where(Invoice.deleted_at.is_(None))
    if direction:
        query = query.where(Invoice.direction == direction)
    if invoice_status:
        query = query.where(Invoice.status == invoice_status)
    if engagement_id:
        query = query.where(Invoice.engagement_id == engagement_id)

    result = await session.execute(
        query.options(selectinload(Invoice.lines))
        .order_by(Invoice.created_at.desc())
        .offset(page.offset)
        .limit(page.page_size)
    )
    return [InvoiceOut.model_validate(row) for row in result.scalars().unique().all()]


@router.post(
    "/invoices",
    response_model=InvoiceOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("erp.invoice.write")],
)
async def create_invoice(session: DbSession, payload: InvoiceCreate) -> InvoiceOut:
    invoice = Invoice(
        number=await svc.next_number(session, Invoice, "INV"),
        direction=payload.direction,
        engagement_id=payload.engagement_id,
        company_id=payload.company_id,
        vendor_id=payload.vendor_id,
        purchase_order_id=payload.purchase_order_id,
        issue_date=payload.issue_date,
        due_date=payload.due_date,
        notes=payload.notes,
    )
    invoice.lines = [InvoiceLine(**line.model_dump()) for line in payload.lines]
    svc.recalculate_invoice(invoice)

    if payload.retention_percent:
        invoice.retention_amount = (
            invoice.subtotal * payload.retention_percent / 100
        ).quantize(invoice.subtotal)
        invoice.total -= invoice.retention_amount

    session.add(invoice)
    await session.flush()
    return InvoiceOut.model_validate(invoice)


@router.post(
    "/invoices/{invoice_id}/issue",
    response_model=InvoiceOut,
    dependencies=[require("erp.invoice.write")],
)
async def issue_invoice(
    session: DbSession, invoice_id: uuid.UUID, actor: CurrentUser
) -> InvoiceOut:
    """Issue an invoice — where a payable converts committed cost into actual."""
    invoice = await _get(
        session, Invoice, invoice_id, "Invoice", options=(selectinload(Invoice.lines),)
    )
    return InvoiceOut.model_validate(await svc.issue_invoice(session, invoice, actor_id=actor.id))


@router.post(
    "/invoices/{invoice_id}/payments",
    response_model=PaymentOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("erp.payment.write")],
)
async def record_payment(
    session: DbSession, invoice_id: uuid.UUID, payload: PaymentIn, actor: CurrentUser
) -> PaymentOut:
    invoice = await _get(
        session, Invoice, invoice_id, "Invoice", options=(selectinload(Invoice.payments),)
    )
    payment = await svc.record_payment(
        session,
        invoice,
        amount=payload.amount,
        paid_on=payload.paid_on or date.today(),
        method=payload.method,
        reference=payload.transaction_ref,
        actor_id=actor.id,
    )
    if payload.notes:
        payment.notes = payload.notes
        await session.flush()
    return PaymentOut.model_validate(payment)


@router.get("/reports/ar-ageing", response_model=AgeingReport, dependencies=[require("erp.read")])
async def ar_ageing(session: DbSession) -> AgeingReport:
    """Receivables by age bucket — the report that gets invoices chased."""
    labels = {
        "current": "Not yet due",
        "1_30": "1-30 days",
        "31_60": "31-60 days",
        "61_90": "61-90 days",
        "90_plus": "Over 90 days",
    }
    data = await svc.ar_ageing(session)
    return AgeingReport(
        as_of=date.today(),
        total_outstanding=sum(data.values()),
        buckets=[
            {"label": labels.get(key, key), "amount": value, "count": 0}
            for key, value in data.items()
        ],
    )


# ----------------------------------------------------------------- expenses
@router.get("/expenses", response_model=list[ExpenseOut], dependencies=[require("erp.read")])
async def list_expenses(
    session: DbSession, page: Pagination, expense_status: DocumentStatus | None = None
) -> list[ExpenseOut]:
    query = select(Expense)
    if expense_status:
        query = query.where(Expense.status == expense_status)
    result = await session.execute(
        query.order_by(Expense.spent_on.desc()).offset(page.offset).limit(page.page_size)
    )
    return [ExpenseOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/expenses",
    response_model=ExpenseOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("erp.write")],
)
async def create_expense(
    session: DbSession, payload: ExpenseCreate, actor: CurrentUser
) -> ExpenseOut:
    expense = Expense(
        reference=await svc.next_number(session, Expense, "EXP"),
        submitted_by_id=actor.id,
        **payload.model_dump(),
    )
    session.add(expense)
    await session.flush()

    await emit(
        session,
        Event.EXPENSE_SUBMITTED,
        entity_type="expense",
        entity_id=expense.id,
        payload={
            "reference": expense.reference,
            "amount": float(expense.amount),
            "description": expense.description,
        },
        actor_id=actor.id,
    )
    return ExpenseOut.model_validate(expense)


@router.post(
    "/expenses/{expense_id}/decision",
    response_model=ExpenseOut,
    dependencies=[require("erp.expense.approve")],
)
async def decide_expense(
    session: DbSession, expense_id: uuid.UUID, payload: ApprovalDecision, actor: CurrentUser
) -> ExpenseOut:
    expense = await _get(session, Expense, expense_id, "Expense")
    if expense.submitted_by_id == actor.id and not actor.is_superuser:
        raise BusinessRuleError("You cannot approve your own expense claim.")

    expense.status = DocumentStatus.APPROVED if payload.approve else DocumentStatus.REJECTED
    expense.approved_by_id = actor.id
    expense.approved_at = datetime.now(UTC)

    # An approved expense is real money spent, so it posts to the budget.
    if payload.approve and expense.engagement_id and expense.cost_code_id:
        await svc.post_to_budget(
            session,
            engagement_id=expense.engagement_id,
            cost_code_id=expense.cost_code_id,
            actual_delta=expense.amount,
        )

    await session.flush()
    return ExpenseOut.model_validate(expense)


# --------------------------------------------------------------- timesheets
@router.get("/timesheets", response_model=list[TimesheetOut], dependencies=[require("erp.read")])
async def list_timesheets(
    session: DbSession,
    page: Pagination,
    user_id: uuid.UUID | None = None,
    engagement_id: uuid.UUID | None = None,
) -> list[TimesheetOut]:
    query = select(Timesheet)
    if user_id:
        query = query.where(Timesheet.user_id == user_id)
    if engagement_id:
        query = query.where(Timesheet.engagement_id == engagement_id)
    result = await session.execute(
        query.order_by(Timesheet.work_date.desc()).offset(page.offset).limit(page.page_size)
    )
    return [TimesheetOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/timesheets",
    response_model=TimesheetOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("erp.timesheet.write")],
)
async def log_time(
    session: DbSession, payload: TimesheetCreate, actor: CurrentUser
) -> TimesheetOut:
    if payload.work_date > date.today():
        raise BusinessRuleError("Time cannot be logged against a future date.")

    entry = Timesheet(user_id=actor.id, **payload.model_dump())
    session.add(entry)
    await session.flush()
    return TimesheetOut.model_validate(entry)


@router.post(
    "/timesheets/{entry_id}/status",
    response_model=TimesheetOut,
    dependencies=[require("erp.timesheet.approve")],
)
async def set_timesheet_status(
    session: DbSession, entry_id: uuid.UUID, payload: StatusChange, actor: CurrentUser
) -> TimesheetOut:
    entry = await _get(session, Timesheet, entry_id, "Timesheet")
    entry.status = payload.status
    if payload.status == DocumentStatus.APPROVED:
        entry.approved_by_id = actor.id
    await session.flush()
    return TimesheetOut.model_validate(entry)


# ---------------------------------------------------------------- inventory
@router.get(
    "/inventory", response_model=list[InventoryItemOut], dependencies=[require("erp.read")]
)
async def list_inventory(
    session: DbSession, page: Pagination, low_stock: bool = False
) -> list[InventoryItemOut]:
    query = select(InventoryItem).where(InventoryItem.is_active.is_(True))
    if low_stock:
        query = query.where(InventoryItem.quantity_on_hand <= InventoryItem.reorder_level)
    result = await session.execute(
        query.order_by(InventoryItem.name).offset(page.offset).limit(page.page_size)
    )
    return [InventoryItemOut.model_validate(row) for row in result.scalars().all()]


@router.post(
    "/inventory",
    response_model=InventoryItemOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("erp.write")],
)
async def create_item(session: DbSession, payload: InventoryItemCreate) -> InventoryItemOut:
    item = InventoryItem(**payload.model_dump())
    session.add(item)
    await session.flush()
    return InventoryItemOut.model_validate(item)


@router.post(
    "/inventory/{item_id}/movements",
    response_model=StockMovementOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require("erp.stock.write")],
)
async def move_stock(
    session: DbSession, item_id: uuid.UUID, payload: StockMovementIn, actor: CurrentUser
) -> StockMovementOut:
    """Post a signed stock movement.

    `quantity_on_hand` is derived from this ledger rather than edited directly,
    so every change to a balance has a reason attached to it.
    """
    movement = await svc.move_stock(
        session,
        item_id=item_id,
        quantity=payload.quantity,
        kind=payload.kind,
        rate=payload.rate,
        moved_on=payload.moved_on or date.today(),
        engagement_id=payload.engagement_id,
        reference=payload.reference,
        actor_id=actor.id,
    )
    if payload.notes:
        movement.notes = payload.notes
        await session.flush()
    return StockMovementOut.model_validate(movement)


@router.get(
    "/inventory/{item_id}/movements",
    response_model=list[StockMovementOut],
    dependencies=[require("erp.read")],
)
async def list_movements(
    session: DbSession, item_id: uuid.UUID, page: Pagination
) -> list[StockMovementOut]:
    result = await session.execute(
        select(StockMovement)
        .where(StockMovement.item_id == item_id)
        .order_by(StockMovement.moved_on.desc())
        .offset(page.offset)
        .limit(page.page_size)
    )
    return [StockMovementOut.model_validate(row) for row in result.scalars().all()]


@router.delete(
    "/vendors/{vendor_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[require("erp.vendor.write")],
)
async def archive_vendor(session: DbSession, vendor_id: uuid.UUID) -> Response:
    vendor = await _get(session, Vendor, vendor_id, "Vendor")
    vendor.deleted_at = datetime.now(UTC)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
