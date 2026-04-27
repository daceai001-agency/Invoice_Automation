"""POST /api/extract/{filename} — run OpenAI extraction on a Kaggle JPG."""
from __future__ import annotations

import time
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException

from invoice_automation.api.deps import get_extractor, get_audit_log
from invoice_automation.api.schemas import ExtractedFields, ExtractResponse

router = APIRouter(prefix="/api")

_PROJECT_ROOT = Path(__file__).resolve().parents[4]
_IMAGES_ROOT = _PROJECT_ROOT / "samples" / "invoices"


def _find_jpg(filename: str) -> Path:
    """Recursively locate filename under the samples/invoices tree."""
    matches = list(_IMAGES_ROOT.rglob(filename))
    if not matches:
        raise HTTPException(status_code=404, detail=f"Image not found: {filename}")
    return matches[0]


@router.post("/extract/{filename}", response_model=ExtractResponse)
def extract_invoice(
    filename: str,
    extractor=Depends(get_extractor),
    audit_log=Depends(get_audit_log),
):
    """Extract structured invoice fields from the named JPG via OpenAI."""
    # Log "received" event only if it hasn't been logged yet (idempotent)
    existing = audit_log.for_invoice(filename)
    if not any(e.stage == "received" for e in existing):
        audit_log.append(invoice_filename=filename, stage="received")

    jpg_path = _find_jpg(filename)
    image_bytes = jpg_path.read_bytes()

    t0 = time.perf_counter()
    result = extractor.extract(image_bytes, image_format="image/jpeg")
    elapsed = round(time.perf_counter() - t0, 3)

    extracted = ExtractedFields(
        vendor_name=result.vendor_name,
        invoice_number=result.invoice_number,
        invoice_date=result.invoice_date.isoformat(),
        due_date=result.due_date.isoformat() if result.due_date else None,
        total_amount=str(result.total_amount),
        currency=result.currency,
        description=result.description,
        confidence=result.confidence,
    )

    # Log "extracted" event with extraction metadata
    audit_log.append(
        invoice_filename=filename,
        stage="extracted",
        model="openai",
        confidence=result.confidence,
        elapsed_seconds=elapsed,
    )

    return ExtractResponse(filename=filename, extracted=extracted, elapsed_seconds=elapsed)
