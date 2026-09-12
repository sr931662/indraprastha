"""ERP tuned for a design-and-build practice.

Rather than a generic ledger, this models what actually controls money on a
construction project:

  Engagement (a job we are delivering)
    └─ Budget lines, by CostCode
    └─ BOQ items  -> measured progress -> what can be billed
    └─ PurchaseOrders -> GRNs -> supplier Invoices (payable)
    └─ Client Invoices (receivable) -> Payments
    └─ Timesheets -> labour cost against the same CostCodes

Committed cost (approved POs) is tracked separately from actual cost (invoiced),
because the gap between them is where construction budgets are really lost.
"""

from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.types import GUID, JSONType, Money, SoftDeleteMixin, TimestampMixin, UUIDMixin
from app.models.enums import (
    DocumentStatus,
    InvoiceDirection,
    InvoiceStatus,
    PaymentMethod,
    StockMovementKind,
)


class CostCode(UUIDMixin, TimestampMixin, Base):
    """Chart of cost codes — the spine that budget, PO, invoice and labour share."""

    __tablename__ = "cost_codes"

    code: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160))
    category: Mapped[str] = mapped_column(String(60), index=True)  # substructure, finishes, MEP…
    parent_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("cost_codes.id", ondelete="SET NULL"), default=None
    )
    unit: Mapped[str] = mapped_column(String(20), default="nos")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)


class Vendor(UUIDMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "vendors"

    code: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200), index=True)
    category: Mapped[str] = mapped_column(String(80), index=True)  # contractor, supplier, consultant

    contact_name: Mapped[str | None] = mapped_column(String(160), default=None)
    email: Mapped[str | None] = mapped_column(String(200), default=None)
    phone: Mapped[str | None] = mapped_column(String(40), default=None)
    address: Mapped[dict] = mapped_column(JSONType, default=dict)

    gstin: Mapped[str | None] = mapped_column(String(20), index=True, default=None)
    pan: Mapped[str | None] = mapped_column(String(12), default=None)
    bank_details: Mapped[dict] = mapped_column(JSONType, default=dict)

    payment_terms_days: Mapped[int] = mapped_column(Integer, default=30)
    # 0-5, updated after each completed PO — feeds vendor selection.
    rating: Mapped[float] = mapped_column(Numeric(3, 2), default=0)
    is_approved: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    is_blacklisted: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    notes: Mapped[str | None] = mapped_column(Text, default=None)


class Engagement(UUIDMixin, TimestampMixin, SoftDeleteMixin, Base):
    """A job we are delivering. Links CRM (the won deal) to ERP (the money)."""

    __tablename__ = "engagements"
    __table_args__ = (Index("ix_engagements_status_start", "status", "start_date"),)

    code: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(220), index=True)
    kind: Mapped[str] = mapped_column(String(40), default="turnkey", index=True)

    deal_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("deals.id", ondelete="SET NULL"), default=None
    )
    company_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("companies.id", ondelete="SET NULL"), index=True, default=None
    )
    # Once complete, an engagement may be published as a case study.
    project_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("projects.id", ondelete="SET NULL"), default=None
    )
    turnkey_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("turnkey_projects.id", ondelete="SET NULL"), default=None
    )

    status: Mapped[str] = mapped_column(String(30), default="active", index=True)
    start_date: Mapped[date | None] = mapped_column(Date, default=None)
    target_end_date: Mapped[date | None] = mapped_column(Date, default=None)
    actual_end_date: Mapped[date | None] = mapped_column(Date, default=None)

    contract_value: Mapped[Decimal] = mapped_column(Money, default=0)
    budget_amount: Mapped[Decimal] = mapped_column(Money, default=0)
    retention_percent: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=5)

    project_manager_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), index=True, default=None
    )
    site_address: Mapped[str | None] = mapped_column(String(400), default=None)
    meta: Mapped[dict] = mapped_column(JSONType, default=dict)

    budget_lines: Mapped[list[BudgetLine]] = relationship(
        back_populates="engagement", cascade="all, delete-orphan", lazy="selectin"
    )


class BudgetLine(UUIDMixin, TimestampMixin, Base):
    """Budget per cost code, with committed and actual tracked separately."""

    __tablename__ = "budget_lines"
    __table_args__ = (
        UniqueConstraint("engagement_id", "cost_code_id", name="uq_budget_engagement_code"),
    )

    engagement_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("engagements.id", ondelete="CASCADE"), index=True
    )
    cost_code_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("cost_codes.id", ondelete="RESTRICT"), index=True
    )

    budgeted_amount: Mapped[Decimal] = mapped_column(Money, default=0)
    # Raised by approved POs, released as invoices land.
    committed_amount: Mapped[Decimal] = mapped_column(Money, default=0)
    # Raised by approved supplier invoices and posted labour.
    actual_amount: Mapped[Decimal] = mapped_column(Money, default=0)

    engagement: Mapped[Engagement] = relationship(back_populates="budget_lines")

    @property
    def forecast_amount(self) -> Decimal:
        return Decimal(self.actual_amount or 0) + Decimal(self.committed_amount or 0)

    @property
    def variance(self) -> Decimal:
        return Decimal(self.budgeted_amount or 0) - self.forecast_amount


class BoqItem(UUIDMixin, TimestampMixin, Base):
    """Bill of quantities line. Measured progress here is what may be billed."""

    __tablename__ = "boq_items"
    __table_args__ = (Index("ix_boq_engagement_code", "engagement_id", "item_code"),)

    engagement_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("engagements.id", ondelete="CASCADE"), index=True
    )
    cost_code_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("cost_codes.id", ondelete="SET NULL"), default=None
    )

    item_code: Mapped[str] = mapped_column(String(30), index=True)
    description: Mapped[str] = mapped_column(Text)
    unit: Mapped[str] = mapped_column(String(20), default="nos")

    quantity: Mapped[Decimal] = mapped_column(Numeric(14, 3), default=0)
    rate: Mapped[Decimal] = mapped_column(Money, default=0)
    quantity_completed: Mapped[Decimal] = mapped_column(Numeric(14, 3), default=0)
    quantity_billed: Mapped[Decimal] = mapped_column(Numeric(14, 3), default=0)

    position: Mapped[int] = mapped_column(Integer, default=0)

    @property
    def amount(self) -> Decimal:
        return Decimal(self.quantity or 0) * Decimal(self.rate or 0)

    @property
    def completed_amount(self) -> Decimal:
        return Decimal(self.quantity_completed or 0) * Decimal(self.rate or 0)

    @property
    def billable_amount(self) -> Decimal:
        pending = Decimal(self.quantity_completed or 0) - Decimal(self.quantity_billed or 0)
        return max(pending, Decimal(0)) * Decimal(self.rate or 0)


class PurchaseOrder(UUIDMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "purchase_orders"
    __table_args__ = (Index("ix_po_status_date", "status", "order_date"),)

    number: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    engagement_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("engagements.id", ondelete="SET NULL"), index=True, default=None
    )
    vendor_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("vendors.id", ondelete="RESTRICT"), index=True
    )

    status: Mapped[str] = mapped_column(String(20), default=DocumentStatus.DRAFT, index=True)
    order_date: Mapped[date | None] = mapped_column(Date, default=None, index=True)
    expected_date: Mapped[date | None] = mapped_column(Date, default=None)

    subtotal: Mapped[Decimal] = mapped_column(Money, default=0)
    tax_amount: Mapped[Decimal] = mapped_column(Money, default=0)
    total: Mapped[Decimal] = mapped_column(Money, default=0, index=True)
    currency: Mapped[str] = mapped_column(String(3), default="INR")

    requested_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)
    approved_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    rejection_reason: Mapped[str | None] = mapped_column(String(300), default=None)

    delivery_address: Mapped[str | None] = mapped_column(String(400), default=None)
    terms: Mapped[str | None] = mapped_column(Text, default=None)

    lines: Mapped[list[PurchaseOrderLine]] = relationship(
        back_populates="order", cascade="all, delete-orphan", lazy="selectin"
    )


class PurchaseOrderLine(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "purchase_order_lines"

    order_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("purchase_orders.id", ondelete="CASCADE"), index=True
    )
    cost_code_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("cost_codes.id", ondelete="SET NULL"), default=None
    )
    item_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("inventory_items.id", ondelete="SET NULL"), default=None
    )

    description: Mapped[str] = mapped_column(Text)
    unit: Mapped[str] = mapped_column(String(20), default="nos")
    quantity: Mapped[Decimal] = mapped_column(Numeric(14, 3), default=0)
    rate: Mapped[Decimal] = mapped_column(Money, default=0)
    tax_percent: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=18)
    quantity_received: Mapped[Decimal] = mapped_column(Numeric(14, 3), default=0)
    position: Mapped[int] = mapped_column(Integer, default=0)

    order: Mapped[PurchaseOrder] = relationship(back_populates="lines")

    @property
    def line_total(self) -> Decimal:
        net = Decimal(self.quantity or 0) * Decimal(self.rate or 0)
        return net + net * Decimal(self.tax_percent or 0) / Decimal(100)


class Invoice(UUIDMixin, TimestampMixin, SoftDeleteMixin, Base):
    """Both directions live in one table, split by `direction`."""

    __tablename__ = "invoices"
    __table_args__ = (Index("ix_invoices_direction_status", "direction", "status", "due_date"),)

    number: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    direction: Mapped[str] = mapped_column(
        String(20), default=InvoiceDirection.RECEIVABLE, index=True
    )
    status: Mapped[str] = mapped_column(String(20), default=InvoiceStatus.DRAFT, index=True)

    engagement_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("engagements.id", ondelete="SET NULL"), index=True, default=None
    )
    company_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("companies.id", ondelete="SET NULL"), index=True, default=None
    )
    vendor_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("vendors.id", ondelete="SET NULL"), index=True, default=None
    )
    purchase_order_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("purchase_orders.id", ondelete="SET NULL"), default=None
    )

    issue_date: Mapped[date | None] = mapped_column(Date, default=None, index=True)
    due_date: Mapped[date | None] = mapped_column(Date, default=None, index=True)

    subtotal: Mapped[Decimal] = mapped_column(Money, default=0)
    tax_amount: Mapped[Decimal] = mapped_column(Money, default=0)
    retention_amount: Mapped[Decimal] = mapped_column(Money, default=0)
    total: Mapped[Decimal] = mapped_column(Money, default=0, index=True)
    amount_paid: Mapped[Decimal] = mapped_column(Money, default=0)
    currency: Mapped[str] = mapped_column(String(3), default="INR")

    notes: Mapped[str | None] = mapped_column(Text, default=None)
    pdf_media_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)

    lines: Mapped[list[InvoiceLine]] = relationship(
        back_populates="invoice", cascade="all, delete-orphan", lazy="selectin"
    )
    payments: Mapped[list[Payment]] = relationship(
        back_populates="invoice", cascade="all, delete-orphan", lazy="selectin"
    )

    @property
    def balance_due(self) -> Decimal:
        return Decimal(self.total or 0) - Decimal(self.amount_paid or 0)

    @property
    def is_overdue(self) -> bool:
        if not self.due_date or self.status in {InvoiceStatus.PAID, InvoiceStatus.VOID}:
            return False
        return self.due_date < date.today() and self.balance_due > 0


class InvoiceLine(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "invoice_lines"

    invoice_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("invoices.id", ondelete="CASCADE"), index=True
    )
    cost_code_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("cost_codes.id", ondelete="SET NULL"), default=None
    )
    boq_item_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("boq_items.id", ondelete="SET NULL"), default=None
    )

    description: Mapped[str] = mapped_column(Text)
    unit: Mapped[str] = mapped_column(String(20), default="nos")
    quantity: Mapped[Decimal] = mapped_column(Numeric(14, 3), default=1)
    rate: Mapped[Decimal] = mapped_column(Money, default=0)
    tax_percent: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=18)
    position: Mapped[int] = mapped_column(Integer, default=0)

    invoice: Mapped[Invoice] = relationship(back_populates="lines")

    @property
    def net_amount(self) -> Decimal:
        return Decimal(self.quantity or 0) * Decimal(self.rate or 0)

    @property
    def tax_of_line(self) -> Decimal:
        return self.net_amount * Decimal(self.tax_percent or 0) / Decimal(100)


class Payment(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "payments"

    reference: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    invoice_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("invoices.id", ondelete="CASCADE"), index=True
    )

    amount: Mapped[Decimal] = mapped_column(Money)
    paid_on: Mapped[date] = mapped_column(Date, index=True)
    method: Mapped[str] = mapped_column(String(30), default=PaymentMethod.BANK_TRANSFER)
    transaction_ref: Mapped[str | None] = mapped_column(String(120), default=None)
    notes: Mapped[str | None] = mapped_column(String(300), default=None)
    recorded_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)

    invoice: Mapped[Invoice] = relationship(back_populates="payments")


class Expense(UUIDMixin, TimestampMixin, Base):
    """Out-of-pocket and petty cash, coded to the same chart as everything else."""

    __tablename__ = "expenses"

    reference: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    engagement_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("engagements.id", ondelete="SET NULL"), index=True, default=None
    )
    cost_code_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("cost_codes.id", ondelete="SET NULL"), default=None
    )

    description: Mapped[str] = mapped_column(String(300))
    amount: Mapped[Decimal] = mapped_column(Money)
    spent_on: Mapped[date] = mapped_column(Date, index=True)
    category: Mapped[str] = mapped_column(String(60), index=True, default="general")

    submitted_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), index=True, default=None)
    status: Mapped[str] = mapped_column(String(20), default=DocumentStatus.SUBMITTED, index=True)
    approved_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    receipt_media_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)
    is_reimbursable: Mapped[bool] = mapped_column(Boolean, default=True)


class Timesheet(UUIDMixin, TimestampMixin, Base):
    """Labour booked to an engagement and cost code."""

    __tablename__ = "timesheets"
    __table_args__ = (Index("ix_timesheets_user_date", "user_id", "work_date"),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    engagement_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("engagements.id", ondelete="SET NULL"), index=True, default=None
    )
    cost_code_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("cost_codes.id", ondelete="SET NULL"), default=None
    )

    work_date: Mapped[date] = mapped_column(Date, index=True)
    hours: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    billable: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    hourly_rate: Mapped[Decimal] = mapped_column(Money, default=0)
    notes: Mapped[str | None] = mapped_column(String(400), default=None)

    status: Mapped[str] = mapped_column(String(20), default=DocumentStatus.DRAFT, index=True)
    approved_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)

    @property
    def cost(self) -> Decimal:
        return Decimal(self.hours or 0) * Decimal(self.hourly_rate or 0)


class InventoryItem(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "inventory_items"

    sku: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200), index=True)
    category: Mapped[str] = mapped_column(String(80), index=True)
    unit: Mapped[str] = mapped_column(String(20), default="nos")

    quantity_on_hand: Mapped[Decimal] = mapped_column(Numeric(14, 3), default=0)
    reorder_level: Mapped[Decimal] = mapped_column(Numeric(14, 3), default=0)
    standard_rate: Mapped[Decimal] = mapped_column(Money, default=0)

    preferred_vendor_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("vendors.id", ondelete="SET NULL"), default=None
    )
    store_location: Mapped[str | None] = mapped_column(String(120), default=None)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)

    @property
    def needs_reorder(self) -> bool:
        return Decimal(self.quantity_on_hand or 0) <= Decimal(self.reorder_level or 0)


class StockMovement(UUIDMixin, TimestampMixin, Base):
    """Append-only stock ledger — quantity_on_hand is derived from these."""

    __tablename__ = "stock_movements"
    __table_args__ = (Index("ix_stock_item_date", "item_id", "moved_on"),)

    item_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("inventory_items.id", ondelete="CASCADE"), index=True
    )
    engagement_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("engagements.id", ondelete="SET NULL"), index=True, default=None
    )
    purchase_order_id: Mapped[uuid.UUID | None] = mapped_column(
        GUID(), ForeignKey("purchase_orders.id", ondelete="SET NULL"), default=None
    )

    kind: Mapped[str] = mapped_column(String(20), default=StockMovementKind.RECEIPT, index=True)
    # Signed: positive adds to stock, negative removes.
    quantity: Mapped[Decimal] = mapped_column(Numeric(14, 3))
    rate: Mapped[Decimal] = mapped_column(Money, default=0)
    moved_on: Mapped[date] = mapped_column(Date, index=True)
    reference: Mapped[str | None] = mapped_column(String(120), default=None)
    notes: Mapped[str | None] = mapped_column(String(300), default=None)
    recorded_by_id: Mapped[uuid.UUID | None] = mapped_column(GUID(), default=None)
