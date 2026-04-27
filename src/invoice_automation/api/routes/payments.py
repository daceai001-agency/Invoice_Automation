"""Payment schedule endpoints — Stage 6."""
from __future__ import annotations

import csv
import io
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse

from invoice_automation.api.deps import get_approval_store, get_qbo_client, get_audit_log
from invoice_automation.api.schemas import (
    PaymentBill,
    PaymentScheduleResponse,
    PaymentSubmitResponse,
)

router = APIRouter(prefix="/api/payments")


def _next_run_date(today: date) -> date:
    """Return the next 15th or 30th from today (inclusive)."""
    # Try 15th of this month
    try:
        d15 = today.replace(day=15)
    except ValueError:
        d15 = None
    # Try 30th of this month
    try:
        d30 = today.replace(day=30)
    except ValueError:
        d30 = None

    candidates = [d for d in [d15, d30] if d is not None and d >= today]
    if candidates:
        return min(candidates)
    # Roll to next month's 15th
    if today.month == 12:
        return date(today.year + 1, 1, 15)
    return date(today.year, today.month + 1, 15)


def _build_approved_bills(qbo, approval_store) -> list[PaymentBill]:
    """Return approved-and-unpaid bills by joining QBO + approval store."""
    # Build a lookup of approved requests keyed by bill_id
    approved_reqs = {
        r.bill_id: r
        for r in approval_store.list_requests()
        if r.status == "approved"
    }

    if not approved_reqs:
        return []

    # Fetch unpaid bills from QBO
    try:
        unpaid_bills = qbo.list_unpaid_bills()
    except Exception:
        return []

    result: list[PaymentBill] = []
    for bill in unpaid_bills:
        if bill.id not in approved_reqs:
            continue
        req = approved_reqs[bill.id]
        # Resolve vendor_name — prefer the approval request's stored name
        vendor_name = req.vendor_name
        # Resolve vendor_id from the bill's VendorRef if available
        vendor_id: str | None = getattr(bill, "vendor_id", None)
        # Fall back gracefully
        total_amount = str(bill.total_amount) if bill.total_amount is not None else req.total_amount
        result.append(
            PaymentBill(
                bill_id=bill.id,
                vendor_name=vendor_name,
                vendor_id=vendor_id,
                total_amount=total_amount,
                currency="USD",
                txn_date=bill.txn_date.isoformat() if bill.txn_date else "",
                due_date=bill.due_date.isoformat() if getattr(bill, "due_date", None) else None,
                approved_by=req.approver_email,
                approved_at=req.decided_at or "",
            )
        )
    return result


@router.get("/schedule", response_model=PaymentScheduleResponse)
def payment_schedule(
    qbo=Depends(get_qbo_client),
    store=Depends(get_approval_store),
):
    """Return approved-and-unpaid bills with next payment run date."""
    today = date.today()
    next_run = _next_run_date(today)
    days_until = (next_run - today).days

    bills = _build_approved_bills(qbo, store)

    try:
        total = sum(Decimal(b.total_amount) for b in bills)
    except InvalidOperation:
        total = Decimal("0")

    return PaymentScheduleResponse(
        next_run_date=next_run.isoformat(),
        days_until_next_run=days_until,
        bills=bills,
        total_amount=str(total),
    )


@router.get("/bank-file.csv")
def bank_csv(
    qbo=Depends(get_qbo_client),
    store=Depends(get_approval_store),
):
    """Download approved-unpaid bills as a bank payment CSV."""
    today = date.today()
    bills = _build_approved_bills(qbo, store)

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        ["ReferenceID", "VendorName", "VendorID", "Amount", "Currency",
         "InvoiceDate", "DueDate", "BillID"]
    )
    for b in bills:
        writer.writerow([
            b.bill_id,
            b.vendor_name,
            b.vendor_id or "",
            b.total_amount,
            b.currency,
            b.txn_date,
            b.due_date or "",
            b.bill_id,
        ])

    buf.seek(0)
    filename = f"payment_run_{today.isoformat()}.csv"
    return StreamingResponse(
        iter([buf.read()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.post("/submit", response_model=PaymentSubmitResponse)
def submit_payment(
    qbo=Depends(get_qbo_client),
    store=Depends(get_approval_store),
    audit_log=Depends(get_audit_log),
):
    """Simulate submitting the payment batch to the bank."""
    today = date.today()
    bills = _build_approved_bills(qbo, store)

    try:
        total = sum(Decimal(b.total_amount) for b in bills)
    except InvalidOperation:
        total = Decimal("0")

    # Log a payment_scheduled event for each bill
    for b in bills:
        audit_log.append(
            invoice_filename=b.vendor_name,   # no filename at this stage — use vendor as key
            stage="payment_scheduled",
            bill_id=b.bill_id,
            amount=b.total_amount,
            vendor_name=b.vendor_name,
        )

    # Generate a batch_id: YYYY-MM-DD-NNN (NNN always 001 for demo)
    batch_id = f"{today.isoformat()}-001"

    return PaymentSubmitResponse(
        submitted=True,
        batch_id=batch_id,
        bill_count=len(bills),
        total_amount=str(total),
    )
