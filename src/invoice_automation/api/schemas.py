"""API-layer Pydantic models for request/response shapes.

These are distinct from the internal QBO/extraction models — they define
the exact JSON contracts the Next.js frontend consumes.
"""
from __future__ import annotations

from decimal import Decimal
from typing import Any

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
