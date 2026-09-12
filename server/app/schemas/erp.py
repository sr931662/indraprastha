"""ERP schemas: engagements, budgets, BOQ, procurement, billing, inventory."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, EmailStr, Field, PlainSerializer

from app.models.enums import (
    DocumentStatus,
    InvoiceDirection,
    PaymentMethod,
    StockMovementKind,
)
from app.schemas.common import ORMModel

# Money crosses the wire as a JSON number with two decimals.
#
# The coercion is not cosmetic: SQLAlchemy's Numeric returns `Decimal` on
# PostgreSQL but plain `int`/`float` on SQLite, so a schema typed as bare
# `Decimal` serialises correctly in production and warns in development. One
# serialiser makes both dialects produce the same payload.
Amount = Annotated[
    Decimal,
    PlainSerializer(lambda v: float(Decimal(str(v or 0))), return_type=float),
]
Quantity = Amount


# ---------------------------------------------------------------- cost codes
class CostCodeOut(ORMModel):
    id: uuid.UUID
    code: str
    name: str
    category: str
    parent_id: uuid.UUID | None = None
    unit: str
    is_active: bool


class CostCodeCreate(BaseModel):
    code: str = Field(min_length=1, max_length=30)
    name: str = Field(min_length=2, max_length=160)
    category: str = Field(max_length=60)
    parent_id: uuid.UUID | None = None
    unit: str = Field("nos", max_length=20)


# ------------------------------------------------------------------- vendors
class VendorOut(ORMModel):
    id: uuid.UUID
    code: str
    name: str
    category: str
    contact_name: str | None = None
    email: str | None = None
    phone: str | None = None
    gstin: str | None = None
    payment_terms_days: int
    rating: Amount
    is_approved: bool
    is_blacklisted: bool
    created_at: datetime


class VendorCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    category: str = Field(max_length=80)
    contact_name: str | None = Field(None, max_length=160)
    email: EmailStr | None = None
    phone: str | None = Field(None, max_length=40)
    gstin: str | None = Field(None, max_length=20)
    pan: str | None = Field(None, max_length=12)
    address: dict = {}
    bank_details: dict = {}
    payment_terms_days: int = Field(30, ge=0, le=180)
    notes: str | None = None


class VendorUpdate(BaseModel):
    name: str | None = Field(None, max_length=200)
    category: str | None = Field(None, max_length=80)
    contact_name: str | None = Field(None, max_length=160)
    email: EmailStr | None = None
    phone: str | None = Field(None, max_length=40)
    payment_terms_days: int | None = Field(None, ge=0, le=180)
    rating: Amount | None = Field(None, ge=0, le=5)
    is_approved: bool | None = None
    is_blacklisted: bool | None = None


# --------------------------------------------------------------- engagements
class EngagementOut(ORMModel):
    id: uuid.UUID
    code: str
    name: str
    kind: str
    status: str
    deal_id: uuid.UUID | None = None
    company_id: uuid.UUID | None = None
    project_id: uuid.UUID | None = None
    turnkey_id: uuid.UUID | None = None
    start_date: date | None = None
    target_end_date: date | None = None
    actual_end_date: date | None = None
    contract_value: Amount
    budget_amount: Amount
    retention_percent: Amount
    project_manager_id: uuid.UUID | None = None
    site_address: str | None = None
    created_at: datetime


class EngagementCreate(BaseModel):
    name: str = Field(min_length=2, max_length=220)
    kind: str = Field("turnkey", max_length=40)
    deal_id: uuid.UUID | None = None
    company_id: uuid.UUID | None = None
    project_id: uuid.UUID | None = None
    turnkey_id: uuid.UUID | None = None
    start_date: date | None = None
    target_end_date: date | None = None
    contract_value: Amount = Field(Decimal("0"), ge=0)
    budget_amount: Amount = Field(Decimal("0"), ge=0)
    retention_percent: Amount = Field(Decimal("5"), ge=0, le=25)
    project_manager_id: uuid.UUID | None = None
    site_address: str | None = Field(None, max_length=400)


class EngagementUpdate(BaseModel):
    name: str | None = Field(None, max_length=220)
    status: str | None = Field(None, max_length=30)
    target_end_date: date | None = None
    actual_end_date: date | None = None
    contract_value: Amount | None = Field(None, ge=0)
    budget_amount: Amount | None = Field(None, ge=0)
    project_manager_id: uuid.UUID | None = None


# ------------------------------------------------------------------ budgets
class BudgetLineOut(ORMModel):
    """`forecast_amount` is actual + committed — the number that matters.

    Reporting only on `actual_amount` is how a project looks healthy right up to
    the month the purchase orders land.
    """

    id: uuid.UUID
    engagement_id: uuid.UUID
    cost_code_id: uuid.UUID
    budgeted_amount: Amount
    committed_amount: Amount
    actual_amount: Amount
    forecast_amount: Amount
    variance_amount: Amount
    consumed_percent: float


class BudgetLineCreate(BaseModel):
    cost_code_id: uuid.UUID
    budgeted_amount: Amount = Field(Decimal("0"), ge=0)


class BudgetLineUpdate(BaseModel):
    budgeted_amount: Amount = Field(ge=0)


class BudgetSummary(BaseModel):
    engagement_id: uuid.UUID
    budgeted: Amount
    committed: Amount
    actual: Amount
    forecast: Amount
    variance: Amount
    consumed_percent: float
    lines: list[BudgetLineOut]


# ---------------------------------------------------------------------- BOQ
class BoqItemOut(ORMModel):
    id: uuid.UUID
    engagement_id: uuid.UUID
    cost_code_id: uuid.UUID | None = None
    item_code: str
    description: str
    unit: str
    quantity: Amount
    rate: Amount
    quantity_completed: Amount
    quantity_billed: Amount
    amount: Amount
    billable_amount: Amount
    position: int


class BoqItemCreate(BaseModel):
    item_code: str = Field(max_length=30)
    description: str = Field(min_length=2)
    unit: str = Field("nos", max_length=20)
    quantity: Amount = Field(Decimal("0"), ge=0)
    rate: Amount = Field(Decimal("0"), ge=0)
    cost_code_id: uuid.UUID | None = None
    position: int = 0


class BoqProgress(BaseModel):
    quantity_completed: Decimal = Field(ge=0)


# -------------------------------------------------------------- procurement
class PurchaseOrderLineIn(BaseModel):
    description: str = Field(min_length=1)
    unit: str = Field("nos", max_length=20)
    quantity: Amount = Field(gt=0)
    rate: Amount = Field(ge=0)
    tax_percent: Amount = Field(Decimal("18"), ge=0, le=50)
    cost_code_id: uuid.UUID | None = None
    item_id: uuid.UUID | None = None
    position: int = 0


class PurchaseOrderLineOut(ORMModel):
    id: uuid.UUID
    description: str
    unit: str
    quantity: Amount
    rate: Amount
    tax_percent: Amount
    quantity_received: Amount
    line_total: Amount
    cost_code_id: uuid.UUID | None = None
    item_id: uuid.UUID | None = None
    position: int


class PurchaseOrderOut(ORMModel):
    id: uuid.UUID
    number: str
    status: str
    engagement_id: uuid.UUID | None = None
    vendor_id: uuid.UUID
    order_date: date | None = None
    expected_date: date | None = None
    subtotal: Amount
    tax_amount: Amount
    total: Amount
    currency: str
    approved_by_id: uuid.UUID | None = None
    approved_at: datetime | None = None
    rejection_reason: str | None = None
    lines: list[PurchaseOrderLineOut] = []
    created_at: datetime


class PurchaseOrderCreate(BaseModel):
    vendor_id: uuid.UUID
    engagement_id: uuid.UUID | None = None
    order_date: date | None = None
    expected_date: date | None = None
    delivery_address: str | None = Field(None, max_length=400)
    terms: str | None = None
    lines: list[PurchaseOrderLineIn] = Field(min_length=1)


class ApprovalDecision(BaseModel):
    approve: bool
    reason: str | None = Field(None, max_length=300)


class GoodsReceipt(BaseModel):
    line_id: uuid.UUID
    quantity: Amount = Field(gt=0)
    received_on: date | None = None


# ------------------------------------------------------------------ billing
class InvoiceLineIn(BaseModel):
    description: str = Field(min_length=1)
    unit: str = Field("nos", max_length=20)
    quantity: Amount = Field(gt=0)
    rate: Amount = Field(ge=0)
    tax_percent: Amount = Field(Decimal("18"), ge=0, le=50)
    cost_code_id: uuid.UUID | None = None
    boq_item_id: uuid.UUID | None = None
    position: int = 0


class InvoiceLineOut(ORMModel):
    id: uuid.UUID
    description: str
    unit: str
    quantity: Amount
    rate: Amount
    tax_percent: Amount
    position: int


class InvoiceOut(ORMModel):
    id: uuid.UUID
    number: str
    direction: str
    status: str
    engagement_id: uuid.UUID | None = None
    company_id: uuid.UUID | None = None
    vendor_id: uuid.UUID | None = None
    purchase_order_id: uuid.UUID | None = None
    issue_date: date | None = None
    due_date: date | None = None
    subtotal: Amount
    tax_amount: Amount
    retention_amount: Amount
    total: Amount
    amount_paid: Amount
    balance_due: Amount
    currency: str
    notes: str | None = None
    lines: list[InvoiceLineOut] = []
    created_at: datetime


class InvoiceCreate(BaseModel):
    direction: InvoiceDirection = InvoiceDirection.RECEIVABLE
    engagement_id: uuid.UUID | None = None
    company_id: uuid.UUID | None = None
    vendor_id: uuid.UUID | None = None
    purchase_order_id: uuid.UUID | None = None
    issue_date: date | None = None
    due_date: date | None = None
    retention_percent: Amount = Field(Decimal("0"), ge=0, le=25)
    notes: str | None = None
    lines: list[InvoiceLineIn] = Field(min_length=1)


class PaymentIn(BaseModel):
    amount: Amount = Field(gt=0)
    paid_on: date | None = None
    method: PaymentMethod = PaymentMethod.BANK_TRANSFER
    transaction_ref: str | None = Field(None, max_length=120)
    notes: str | None = Field(None, max_length=300)


class PaymentOut(ORMModel):
    id: uuid.UUID
    reference: str
    invoice_id: uuid.UUID
    amount: Amount
    paid_on: date
    method: str
    transaction_ref: str | None = None
    created_at: datetime


class AgeingBucket(BaseModel):
    label: str
    amount: Amount
    count: int


class AgeingReport(BaseModel):
    as_of: date
    total_outstanding: Amount
    buckets: list[AgeingBucket]


# ----------------------------------------------------------------- expenses
class ExpenseOut(ORMModel):
    id: uuid.UUID
    reference: str
    engagement_id: uuid.UUID | None = None
    cost_code_id: uuid.UUID | None = None
    description: str
    amount: Amount
    spent_on: date
    category: str
    status: str
    submitted_by_id: uuid.UUID | None = None
    approved_by_id: uuid.UUID | None = None
    approved_at: datetime | None = None
    is_reimbursable: bool
    created_at: datetime


class ExpenseCreate(BaseModel):
    description: str = Field(min_length=2, max_length=300)
    amount: Amount = Field(gt=0)
    spent_on: date
    category: str = Field("general", max_length=60)
    engagement_id: uuid.UUID | None = None
    cost_code_id: uuid.UUID | None = None
    is_reimbursable: bool = True


# --------------------------------------------------------------- timesheets
class TimesheetOut(ORMModel):
    id: uuid.UUID
    user_id: uuid.UUID
    engagement_id: uuid.UUID | None = None
    cost_code_id: uuid.UUID | None = None
    work_date: date
    hours: Amount
    billable: bool
    hourly_rate: Amount
    status: str
    notes: str | None = None


class TimesheetCreate(BaseModel):
    work_date: date
    hours: Decimal = Field(gt=0, le=24)
    engagement_id: uuid.UUID | None = None
    cost_code_id: uuid.UUID | None = None
    billable: bool = True
    notes: str | None = Field(None, max_length=400)


class StatusChange(BaseModel):
    status: DocumentStatus


# ---------------------------------------------------------------- inventory
class InventoryItemOut(ORMModel):
    id: uuid.UUID
    sku: str
    name: str
    category: str
    unit: str
    quantity_on_hand: Amount
    reorder_level: Amount
    standard_rate: Amount
    needs_reorder: bool
    store_location: str | None = None
    is_active: bool


class InventoryItemCreate(BaseModel):
    sku: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=2, max_length=200)
    category: str = Field(max_length=80)
    unit: str = Field("nos", max_length=20)
    reorder_level: Decimal = Field(Decimal("0"), ge=0)
    standard_rate: Amount = Field(Decimal("0"), ge=0)
    preferred_vendor_id: uuid.UUID | None = None
    store_location: str | None = Field(None, max_length=120)


class StockMovementIn(BaseModel):
    kind: StockMovementKind = StockMovementKind.RECEIPT
    quantity: Amount = Field(description="Signed: positive receives, negative issues.")
    rate: Amount = Field(Decimal("0"), ge=0)
    moved_on: date | None = None
    engagement_id: uuid.UUID | None = None
    reference: str | None = Field(None, max_length=120)
    notes: str | None = Field(None, max_length=300)


class StockMovementOut(ORMModel):
    id: uuid.UUID
    item_id: uuid.UUID
    kind: str
    quantity: Amount
    rate: Amount
    moved_on: date
    engagement_id: uuid.UUID | None = None
    reference: str | None = None
    created_at: datetime
