"""GET /api/inbox — returns first N invoices from the local Kaggle dataset."""
from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, Query

from invoice_automation.api.schemas import (
    GroundTruth,
    InboxResponse,
    InvoiceListItem,
)
from invoice_automation import dataset

router = APIRouter(prefix="/api")

# Resolve the CSV path once at import time (relative to project root)
_PROJECT_ROOT = Path(__file__).resolve().parents[4]
_CSV_PATH = _PROJECT_ROOT / "samples" / "invoices" / "batch_1" / "batch_1" / "batch1_1.csv"


@router.get("/inbox", response_model=InboxResponse)
def list_inbox(limit: int = Query(default=50, ge=1, le=1000)):
    """Return the first `limit` invoices from the Kaggle CSV."""
    rows = dataset.load_first_n(_CSV_PATH, limit)
    items = [
        InvoiceListItem(
            filename=row.filename,
            ground_truth=GroundTruth(
                vendor_name=row.seller_name,
                invoice_number=row.invoice_number,
                invoice_date=row.invoice_date.isoformat(),
                total_amount=str(row.total_amount),
            ),
        )
        for row in rows
    ]
    return InboxResponse(invoices=items, total=len(items))
