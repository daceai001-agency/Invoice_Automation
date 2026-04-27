"""POST /api/post — post an extracted invoice to QBO as a Bill."""
from __future__ import annotations

from datetime import date
from decimal import Decimal
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException

from invoice_automation.api.deps import get_qbo_client, get_audit_log, get_approval_store
from invoice_automation.api.schemas import PostRequest, PostResponse
from invoice_automation import dataset
from invoice_automation.filing import file_invoice

router = APIRouter(prefix="/api")

_PROJECT_ROOT = Path(__file__).resolve().parents[4]
_IMAGES_ROOT = _PROJECT_ROOT / "samples" / "invoices"
_ARCHIVE_ROOT = _PROJECT_ROOT / "archive"


def _find_jpg(filename: str) -> Path:
    matches = list(_IMAGES_ROOT.rglob(filename))
    if not matches:
        raise HTTPException(status_code=404, detail=f"Image not found: {filename}")
    return matches[0]


@router.post("/post", response_model=PostResponse)
def post_invoice(
    body: PostRequest,
    qbo=Depends(get_qbo_client),
    audit_log=Depends(get_audit_log),
    approval_store=Depends(get_approval_store),
):
    """Find/create a vendor, create a QBO Bill, attach the PDF, file it, and create an approval request."""
    ext = body.extracted

    # 1. Find or create vendor
    try:
        vendor = qbo.find_or_create_vendor(ext.vendor_name)
    except Exception as exc:
        audit_log.append(
            invoice_filename=body.filename,
            stage="posted",
            error=f"vendor step failed: {exc}",
        )
        raise HTTPException(status_code=500, detail=f"Vendor step failed: {exc}") from exc

    if vendor.id is None:
        raise HTTPException(status_code=500, detail="Vendor created but has no ID")

    # 2. Resolve expense account
    account_id = body.account_id
    if not account_id:
        try:
            accounts = qbo.list_expense_accounts()
        except Exception as exc:
            audit_log.append(
                invoice_filename=body.filename,
                stage="posted",
                error=f"account lookup failed: {exc}",
            )
            raise HTTPException(status_code=500, detail=f"Account lookup failed: {exc}") from exc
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
    try:
        bill = qbo.create_bill(
            vendor_id=vendor.id,
            account_id=account_id,
            total_amount=total_amount,
            txn_date=txn_date,
            line_description=ext.description or f"Invoice {ext.invoice_number or body.filename}",
            currency_ref=ext.currency or "USD",
            private_note=private_note,
        )
    except Exception as exc:
        audit_log.append(
            invoice_filename=body.filename,
            stage="posted",
            error=f"bill creation failed: {exc}",
        )
        raise HTTPException(status_code=500, detail=f"Bill creation failed: {exc}") from exc

    # 6. Convert JPG → PDF and upload attachment
    jpg_path = _find_jpg(body.filename)
    pdf_bytes = dataset.jpg_to_pdf(jpg_path)
    pdf_filename = body.filename.rsplit(".", 1)[0] + ".pdf"
    try:
        attachable = qbo.upload_attachment(
            pdf_bytes,
            pdf_filename,
            content_type="application/pdf",
            attach_to=("Bill", bill.id),
        )
    except Exception as exc:
        # Bill was created — still log partial success then re-raise
        audit_log.append(
            invoice_filename=body.filename,
            stage="posted",
            bill_id=bill.id,
            vendor_id=vendor.id,
            error=f"attachment upload failed: {exc}",
        )
        raise HTTPException(status_code=500, detail=f"Attachment upload failed: {exc}") from exc

    # 7. Build sandbox URL
    sandbox_url = f"https://app.sandbox.qbo.intuit.com/app/bill?txnId={bill.id}"

    # 8. File the invoice locally
    try:
        archive_path, sha1 = file_invoice(
            pdf_bytes=pdf_bytes,
            vendor_name=ext.vendor_name,
            invoice_number=ext.invoice_number or body.filename.rsplit(".", 1)[0],
            invoice_date=txn_date,
            archive_root=_ARCHIVE_ROOT,
        )
        archive_path_str = str(archive_path)
    except Exception as exc:
        archive_path_str = ""
        sha1 = ""

    # 9. Log "filed" event
    if archive_path_str:
        audit_log.append(
            invoice_filename=body.filename,
            stage="filed",
            archive_path=archive_path_str,
            sha1=sha1,
        )

    # 10. Log "posted" event
    audit_log.append(
        invoice_filename=body.filename,
        stage="posted",
        bill_id=bill.id,
        vendor_id=vendor.id,
        attachment_id=attachable.id,
        sandbox_url=sandbox_url,
    )

    # 11. Create approval request
    try:
        approval_req = approval_store.create_request(
            invoice_filename=body.filename,
            bill_id=bill.id,
            vendor_name=ext.vendor_name,
            total_amount=str(total_amount),
        )
        audit_log.append(
            invoice_filename=body.filename,
            stage="approval_sent",
            request_id=approval_req.request_id,
            approver_email=approval_req.approver_email,
            approver_name=approval_req.approver_name,
        )
    except Exception as exc:
        # Non-fatal — return bill result even if approval creation fails
        approval_req = None

    response = PostResponse(
        bill_id=bill.id,
        vendor_id=vendor.id,
        attachment_id=attachable.id,
        sandbox_url=sandbox_url,
        archive_path=archive_path_str or None,
        sha1=sha1 or None,
        approval_request_id=approval_req.request_id if approval_req else None,
        approver_email=approval_req.approver_email if approval_req else None,
        approver_name=approval_req.approver_name if approval_req else None,
    )
    return response
