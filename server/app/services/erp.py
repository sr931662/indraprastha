"""ERP services: document totals, approvals, budget posting and cash application.

The rule that matters throughout: **committed** cost (approved POs) and
**actual** cost (invoiced/posted) are tracked separately. Collapsing them is how
construction budgets silently overrun.
"""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.automation.events import Event, emit
from app.core.errors import BusinessRuleError, NotFoundError
from app.models.enums import DocumentStatus, InvoiceDirection, InvoiceStatus
from app.models.erp import (
    BudgetLine,
    Engagement,
    InventoryItem,
    Invoice,
    Payment,
    PurchaseOrder,
    StockMovement,
)

# Emit a budget event once forecast cost crosses these fractions of budget.
BUDGET_ALERT_THRESHOLDS = (Decimal("0.80"), Decimal("0.95"), Decimal("1.00"))


def d(value: Any) -> Decimal:
    return value if isinstance(value, Decimal) else Decimal(str(value or 0))


async def next_number(
    session: AsyncSession, model: Any, prefix: str, field: str | None = None
) -> str:
    """Sequential document number, e.g. PO-2026-0007.

    `field` names the unique column to probe; it defaults to whichever of
    `number` or `code` the model actually has, because invoices and purchase
    orders call it `number` while vendors and engagements call it `code`.

    The probe loop exists because counting rows is not the same as knowing the
    next free number once anything has been deleted.
    """
    column_name = field or ("number" if hasattr(model, "number") else "code")
    column = getattr(model, column_name)

    year = datetime.now(UTC).year
    result = await session.execute(
        select(func.count()).select_from(model).where(column.like(f"{prefix}-{year}-%"))
    )
    sequence = (result.scalar() or 0) + 1

    for offset in range(50):
        candidate = f"{prefix}-{year}-{sequence + offset:04d}"
        exists = await session.execute(select(model.id).where(column == candidate))
        if exists.scalar_one_or_none() is None:
            return candidate

    return f"{prefix}-{year}-{uuid.uuid4().hex[:6].upper()}"


# ----------------------------------------------------------- purchase orders
def recalculate_po(order: PurchaseOrder) -> PurchaseOrder:
    subtotal = Decimal(0)
    tax = Decimal(0)

    for line in order.lines:
        net = d(line.quantity) * d(line.rate)
        subtotal += net
        tax += net * d(line.tax_percent) / Decimal(100)

    order.subtotal = subtotal
    order.tax_amount = tax
    order.total = subtotal + tax
    return order


async def submit_po(
    session: AsyncSession, order: PurchaseOrder, actor_id: uuid.UUID | None = None
) -> PurchaseOrder:
    if order.status != DocumentStatus.DRAFT:
        raise BusinessRuleError("Only a draft purchase order can be submitted.")
    if not order.lines:
        raise BusinessRuleError("A purchase order needs at least one line.")

    recalculate_po(order)
    order.status = DocumentStatus.SUBMITTED
    order.requested_by_id = actor_id or order.requested_by_id
    await session.flush()

    await emit(
        session,
        Event.PO_SUBMITTED,
        entity_type="purchase_order",
        entity_id=order.id,
        payload={
            "number": order.number,
            "total": float(order.total),
            "vendor_id": str(order.vendor_id),
            "engagement_id": str(order.engagement_id) if order.engagement_id else None,
        },
        actor_id=actor_id,
    )
    return order


async def approve_po(
    session: AsyncSession, order: PurchaseOrder, actor_id: uuid.UUID | None = None
) -> PurchaseOrder:
    """Approve and commit the cost against the budget."""
    if order.status != DocumentStatus.SUBMITTED:
        raise BusinessRuleError("Only a submitted purchase order can be approved.")

    order.status = DocumentStatus.APPROVED
    order.approved_by_id = actor_id
    order.approved_at = datetime.now(UTC)

    if order.engagement_id:
        for line in order.lines:
            if line.cost_code_id:
                await post_to_budget(
                    session,
                    engagement_id=order.engagement_id,
                    cost_code_id=line.cost_code_id,
                    committed_delta=line.line_total,
                )

    await session.flush()
    await emit(
        session,
        Event.PO_APPROVED,
        entity_type="purchase_order",
        entity_id=order.id,
        payload={
            "number": order.number,
            "total": float(order.total),
            "vendor_id": str(order.vendor_id),
            "approved_by": str(actor_id) if actor_id else None,
        },
        actor_id=actor_id,
    )
    return order


async def reject_po(
    session: AsyncSession, order: PurchaseOrder, reason: str, actor_id: uuid.UUID | None = None
) -> PurchaseOrder:
    if order.status != DocumentStatus.SUBMITTED:
        raise BusinessRuleError("Only a submitted purchase order can be rejected.")

    order.status = DocumentStatus.REJECTED
    order.rejection_reason = reason
    await session.flush()
    await emit(
        session,
        Event.PO_REJECTED,
        entity_type="purchase_order",
        entity_id=order.id,
        payload={"number": order.number, "reason": reason},
        actor_id=actor_id,
    )
    return order


# ------------------------------------------------------------------ budgets
async def post_to_budget(
    session: AsyncSession,
    *,
    engagement_id: uuid.UUID,
    cost_code_id: uuid.UUID,
    committed_delta: Decimal | float = 0,
    actual_delta: Decimal | float = 0,
) -> BudgetLine:
    """Move money between committed and actual on a budget line.

    Creates the line if the engagement has no budget for that cost code yet, so
    unbudgeted spend still shows up rather than vanishing.
    """
    result = await session.execute(
        select(BudgetLine).where(
            BudgetLine.engagement_id == engagement_id, BudgetLine.cost_code_id == cost_code_id
        )
    )
    line = result.scalar_one_or_none()

    if line is None:
        line = BudgetLine(
            engagement_id=engagement_id, cost_code_id=cost_code_id, budgeted_amount=Decimal(0)
        )
        session.add(line)
        await session.flush()

    before_ratio = _budget_ratio(line)

    line.committed_amount = max(Decimal(0), d(line.committed_amount) + d(committed_delta))
    line.actual_amount = max(Decimal(0), d(line.actual_amount) + d(actual_delta))
    await session.flush()

    after_ratio = _budget_ratio(line)

    # Fire once per threshold crossed, not on every posting.
    for threshold in BUDGET_ALERT_THRESHOLDS:
        if before_ratio < threshold <= after_ratio:
            await emit(
                session,
                Event.BUDGET_THRESHOLD_CROSSED,
                entity_type="budget_line",
                entity_id=line.id,
                payload={
                    "engagement_id": str(engagement_id),
                    "cost_code_id": str(cost_code_id),
                    "threshold": float(threshold),
                    "budgeted": float(line.budgeted_amount),
                    "forecast": float(line.forecast_amount),
                    "variance": float(line.variance),
                },
            )

    return line


def _budget_ratio(line: BudgetLine) -> Decimal:
    budget = d(line.budgeted_amount)
    if budget <= 0:
        return Decimal(0)
    return line.forecast_amount / budget


async def engagement_financials(session: AsyncSession, engagement_id: uuid.UUID) -> dict[str, Any]:
    """The numbers a project manager actually asks for."""
    engagement = await session.get(Engagement, engagement_id)
    if engagement is None:
        raise NotFoundError("Engagement", engagement_id)

    budgeted = committed = actual = Decimal(0)
    for line in engagement.budget_lines:
        budgeted += d(line.budgeted_amount)
        committed += d(line.committed_amount)
        actual += d(line.actual_amount)

    billed = await session.execute(
        select(func.coalesce(func.sum(Invoice.total), 0)).where(
            Invoice.engagement_id == engagement_id,
            Invoice.direction == InvoiceDirection.RECEIVABLE,
            Invoice.status != InvoiceStatus.VOID,
        )
    )
    received = await session.execute(
        select(func.coalesce(func.sum(Invoice.amount_paid), 0)).where(
            Invoice.engagement_id == engagement_id,
            Invoice.direction == InvoiceDirection.RECEIVABLE,
            Invoice.status != InvoiceStatus.VOID,
        )
    )

    billed_total = d(billed.scalar())
    received_total = d(received.scalar())
    forecast = committed + actual
    contract = d(engagement.contract_value)

    return {
        "engagement_id": str(engagement_id),
        "code": engagement.code,
        "name": engagement.name,
        "contract_value": float(contract),
        "budgeted_cost": float(budgeted),
        "committed_cost": float(committed),
        "actual_cost": float(actual),
        "forecast_cost": float(forecast),
        "cost_variance": float(budgeted - forecast),
        "billed": float(billed_total),
        "received": float(received_total),
        "outstanding": float(billed_total - received_total),
        "unbilled": float(contract - billed_total),
        "gross_margin": float(contract - forecast),
        "margin_percent": float((contract - forecast) / contract * 100) if contract else 0.0,
    }


# ----------------------------------------------------------------- invoices
def recalculate_invoice(invoice: Invoice) -> Invoice:
    subtotal = Decimal(0)
    tax = Decimal(0)

    for line in invoice.lines:
        subtotal += line.net_amount
        tax += line.tax_of_line

    invoice.subtotal = subtotal
    invoice.tax_amount = tax
    invoice.total = subtotal + tax - d(invoice.retention_amount)
    return invoice


async def issue_invoice(
    session: AsyncSession, invoice: Invoice, actor_id: uuid.UUID | None = None
) -> Invoice:
    if invoice.status != InvoiceStatus.DRAFT:
        raise BusinessRuleError("Only a draft invoice can be issued.")
    if not invoice.lines:
        raise BusinessRuleError("An invoice needs at least one line.")

    recalculate_invoice(invoice)
    invoice.status = InvoiceStatus.ISSUED
    invoice.issue_date = invoice.issue_date or date.today()

    # A payable invoice converts committed cost into actual cost.
    if invoice.direction == InvoiceDirection.PAYABLE and invoice.engagement_id:
        for line in invoice.lines:
            if line.cost_code_id:
                amount = line.net_amount + line.tax_of_line
                await post_to_budget(
                    session,
                    engagement_id=invoice.engagement_id,
                    cost_code_id=line.cost_code_id,
                    committed_delta=-amount,
                    actual_delta=amount,
                )

    await session.flush()
    await emit(
        session,
        Event.INVOICE_ISSUED,
        entity_type="invoice",
        entity_id=invoice.id,
        payload={
            "number": invoice.number,
            "direction": invoice.direction,
            "total": float(invoice.total),
            "due_date": invoice.due_date.isoformat() if invoice.due_date else None,
        },
        actor_id=actor_id,
    )
    return invoice


async def record_payment(
    session: AsyncSession,
    invoice: Invoice,
    *,
    amount: Decimal | float,
    paid_on: date,
    method: str,
    reference: str | None = None,
    actor_id: uuid.UUID | None = None,
) -> Payment:
    """Apply cash and move the invoice status accordingly."""
    amount = d(amount)
    if amount <= 0:
        raise BusinessRuleError("Payment amount must be greater than zero.")
    if invoice.status in {InvoiceStatus.VOID, InvoiceStatus.DRAFT}:
        raise BusinessRuleError("Cannot record a payment against this invoice.")
    if amount > invoice.balance_due:
        raise BusinessRuleError(
            f"Payment exceeds the balance due ({float(invoice.balance_due):.2f})."
        )

    payment = Payment(
        reference=reference or await next_number(session, Payment, "PAY"),
        invoice_id=invoice.id,
        amount=amount,
        paid_on=paid_on,
        method=method,
        recorded_by_id=actor_id,
    )
    session.add(payment)

    invoice.amount_paid = d(invoice.amount_paid) + amount
    invoice.status = (
        InvoiceStatus.PAID if invoice.balance_due <= 0 else InvoiceStatus.PARTIALLY_PAID
    )
    await session.flush()

    await emit(
        session,
        Event.PAYMENT_RECORDED,
        entity_type="invoice",
        entity_id=invoice.id,
        payload={
            "number": invoice.number,
            "amount": float(amount),
            "balance_due": float(invoice.balance_due),
            "status": invoice.status,
        },
        actor_id=actor_id,
    )
    if invoice.status == InvoiceStatus.PAID:
        await emit(
            session,
            Event.INVOICE_PAID,
            entity_type="invoice",
            entity_id=invoice.id,
            payload={"number": invoice.number, "total": float(invoice.total)},
            actor_id=actor_id,
        )

    return payment


# ---------------------------------------------------------------- inventory
async def move_stock(
    session: AsyncSession,
    *,
    item_id: uuid.UUID,
    quantity: Decimal | float,
    kind: str,
    moved_on: date | None = None,
    engagement_id: uuid.UUID | None = None,
    rate: Decimal | float = 0,
    reference: str | None = None,
    actor_id: uuid.UUID | None = None,
) -> StockMovement:
    """Append to the stock ledger and keep the cached on-hand figure in step."""
    item = await session.get(InventoryItem, item_id)
    if item is None:
        raise NotFoundError("Inventory item", item_id)

    quantity = d(quantity)
    if quantity == 0:
        raise BusinessRuleError("Stock movement quantity cannot be zero.")

    new_on_hand = d(item.quantity_on_hand) + quantity
    if new_on_hand < 0:
        raise BusinessRuleError(
            f"Not enough stock: {float(item.quantity_on_hand)} {item.unit} on hand."
        )

    movement = StockMovement(
        item_id=item_id,
        engagement_id=engagement_id,
        kind=kind,
        quantity=quantity,
        rate=d(rate) or d(item.standard_rate),
        moved_on=moved_on or date.today(),
        reference=reference,
        recorded_by_id=actor_id,
    )
    session.add(movement)

    was_above = not item.needs_reorder
    item.quantity_on_hand = new_on_hand
    await session.flush()

    if was_above and item.needs_reorder:
        await emit(
            session,
            Event.STOCK_BELOW_REORDER,
            entity_type="inventory_item",
            entity_id=item.id,
            payload={
                "sku": item.sku,
                "name": item.name,
                "on_hand": float(item.quantity_on_hand),
                "reorder_level": float(item.reorder_level),
            },
        )

    return movement


async def ar_ageing(session: AsyncSession) -> dict[str, float]:
    """Receivables bucketed by how overdue they are."""
    result = await session.execute(
        select(Invoice).where(
            Invoice.direction == InvoiceDirection.RECEIVABLE,
            Invoice.status.in_(
                [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.OVERDUE]
            ),
        )
    )

    buckets = {"current": 0.0, "1_30": 0.0, "31_60": 0.0, "61_90": 0.0, "90_plus": 0.0}
    today = date.today()

    for invoice in result.scalars().unique().all():
        balance = float(invoice.balance_due)
        if balance <= 0:
            continue
        days = (today - invoice.due_date).days if invoice.due_date else 0

        if days <= 0:
            buckets["current"] += balance
        elif days <= 30:
            buckets["1_30"] += balance
        elif days <= 60:
            buckets["31_60"] += balance
        elif days <= 90:
            buckets["61_90"] += balance
        else:
            buckets["90_plus"] += balance

    return buckets
