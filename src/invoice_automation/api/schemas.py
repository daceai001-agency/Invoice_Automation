"""API-layer Pydantic models for request/response shapes.

These are distinct from the internal QBO/extraction models — they define
the exact JSON contracts the Next.js frontend consumes.
"""
from __future__ import annotations

from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel


# ---------------------------------------------------------------------------
# /api/inbox
# ---------------------------------------------------------------------------

class GroundTruth(BaseModel):
    vendor_name: str
    invoice_number: str
    invoice_date: str  # ISO date string
    total_amount: str  # decimal as string


class InvoiceListItem(BaseModel):
    filename: str
    ground_truth: GroundTruth


class InboxResponse(BaseModel):
    invoices: list[InvoiceListItem]
    total: int


# ---------------------------------------------------------------------------
# /api/extract
# ---------------------------------------------------------------------------

class ExtractedFields(BaseModel):
    vendor_name: str
    invoice_number: str | None = None
    invoice_date: str  # ISO date
    due_date: str | None = None
    total_amount: str
    currency: str = "USD"
    description: str | None = None
    confidence: float = 1.0


class ExtractResponse(BaseModel):
    filename: str
    extracted: ExtractedFields
    elapsed_seconds: float


# ---------------------------------------------------------------------------
# /api/post
# ---------------------------------------------------------------------------

class PostRequest(BaseModel):
    filename: str
    extracted: ExtractedFields
    account_id: str | None = None


class PostResponse(BaseModel):
    bill_id: str
    vendor_id: str
    attachment_id: str
    sandbox_url: str
    # New fields from filing + approval
    archive_path: str | None = None
    sha1: str | None = None
    approval_request_id: str | None = None
    approver_email: str | None = None
    approver_name: str | None = None


# ---------------------------------------------------------------------------
# /api/qbo/*
# ---------------------------------------------------------------------------

class QBOItem(BaseModel):
    id: str
    display_name: str


class QBOListResponse(BaseModel):
    items: list[QBOItem]


class VendorListResponse(BaseModel):
    vendors: list[QBOItem]


class AccountListResponse(BaseModel):
    accounts: list[QBOItem]


class PostedBill(BaseModel):
    bill_id: str
    vendor_id: str | None
    total_amount: str
    txn_date: str
    private_note: str | None


class PostedBillsResponse(BaseModel):
    bills: list[PostedBill]


# ---------------------------------------------------------------------------
# /api/audit
# ---------------------------------------------------------------------------

class AuditEventOut(BaseModel):
    stage: str
    timestamp: str
    details: dict


class AuditResponse(BaseModel):
    invoice_filename: str
    events: list[AuditEventOut]


# ---------------------------------------------------------------------------
# /api/archive
# ---------------------------------------------------------------------------

class ArchiveResponse(BaseModel):
    tree: dict


# ---------------------------------------------------------------------------
# /api/approvals
# ---------------------------------------------------------------------------

class ApproverOut(BaseModel):
    name: str
    email: str
    projects: list[str]


class ApproversResponse(BaseModel):
    approvers: list[ApproverOut]


class ApprovalRequestOut(BaseModel):
    request_id: str
    invoice_filename: str
    bill_id: str
    vendor_name: str
    total_amount: str
    approver_email: str
    approver_name: str
    sent_at: str
    status: str
    decided_at: str | None = None
    decision_note: str | None = None


class ApprovalsListResponse(BaseModel):
    requests: list[ApprovalRequestOut]


class DecideBody(BaseModel):
    decision: Literal["approved", "rejected"]
    note: str | None = None


# ---------------------------------------------------------------------------
# /api/payments
# ---------------------------------------------------------------------------

class PaymentBill(BaseModel):
    bill_id: str
    vendor_name: str
    vendor_id: str | None
    total_amount: str
    currency: str
    txn_date: str
    due_date: str | None
    approved_by: str
    approved_at: str


class PaymentScheduleResponse(BaseModel):
    next_run_date: str
    days_until_next_run: int
    bills: list[PaymentBill]
    total_amount: str


class PaymentSubmitResponse(BaseModel):
    submitted: bool
    batch_id: str
    bill_count: int
    total_amount: str
