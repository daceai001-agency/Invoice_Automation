"""POST /api/post — post an extracted invoice to QBO as a Bill."""
from __future__ import annotations

from datetime import date
from decimal import Decimal
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException

from invoice_automation.api.deps import get_qbo_client
from invoice_automation.api.schemas import PostRequest, PostResponse
from invoice_automation import dataset

router = APIRouter(prefix="/api")

_PROJECT_ROOT = Path(__file__).resolve().parents[4]
_IMAGES_ROOT = _PROJECT_ROOT / "samples" / "invoices"


def _find_jpg(filename: str) -> Path:
    matches = list(_IMAGES_ROOT.rglob(filename))
    if not matches:
        raise HTTPException(status_code=404, detail=f"Image not found: {filename}")
    return matches[0]


@router.post("/post", response_model=PostResponse)
def post_invoice(body: PostRequest, qbo=Depends(get_qbo_client)):
    """Find/create a vendor, create a QBO Bill, and attach the PDF."""
    ext = body.extracted

    # 1. Find or create vendor
    vendor = qbo.find_or_create_vendor(ext.vendor_name)
    if vendor.id is None:
        raise HTTPException(status_code=500, detail="Vendor created but has no ID")

    # 2. Resolve expense account
    account_id = body.account_id
    if not account_id:
        accounts = qbo.list_expense_accounts()
        if not accounts:
            raise HTTPException(status_code=500, detail="No expense accounts found in QBO")
        account_id = accounts[0].id

    # 3. Parse invoice date
    try:
        txn_date = date.fromisoformat(ext.invoice_date)
    except ValueError:
        raise HTTPException(status_code=422, detail=f"Invalid invoice_date: {ext.invoice_date!r}")

    # 4. Parse total amount
    try:
        total_amount = Decimal(ext.total_amount)
    except Exception:
        raise HTTPException(status_code=422, detail=f"Invalid total_amount: {ext.total_amount!r}")

    # 5. Create the bill
    private_note = f"kaggle-pipeline:{body.filename}"
    bill = qbo.create_bill(
        vendor_id=vendor.id,
        account_id=account_id,
        total_amount=total_amount,
        txn_date=txn_date,
        line_description=ext.description or f"Invoice {ext.invoice_number or body.filename}",
        currency_ref=ext.currency or "USD",
        private_note=private_note,
    )

    # 6. Convert JPG → PDF and upload attachment
    jpg_path = _find_jpg(body.filename)
    pdf_bytes = dataset.jpg_to_pdf(jpg_path)
    pdf_filename = body.filename.rsplit(".", 1)[0] + ".pdf"
    attachable = qbo.upload_attachment(
        pdf_bytes,
        pdf_filename,
        content_type="application/pdf",
        attach_to=("Bill", bill.id),
    )

    # 7. Build sandbox URL
    realm_id = qbo._tokens.realm_id  # type: ignore[union-attr]
    sandbox_url = (
        f"https://app.sandbox.qbo.intuit.com/app/bill?txnId={bill.id}"
    )

    return PostResponse(
        bill_id=bill.id,
        vendor_id=vendor.id,
        attachment_id=attachable.id,
        sandbox_url=sandbox_url,
    )
