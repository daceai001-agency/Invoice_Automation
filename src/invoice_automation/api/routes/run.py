"""GET /api/run/sample-invoices — return N random invoice records from the Kaggle dataset."""
from __future__ import annotations

import random
import sys
from pathlib import Path

from fastapi import APIRouter, Query

# Walk the Kaggle dataset to find sample JPGs
_PROJECT_ROOT = Path(__file__).resolve().parents[4]
SAMPLES_ROOT = _PROJECT_ROOT / "samples" / "invoices" / "batch_1" / "batch_1"

router = APIRouter(prefix="/api/run")


@router.get("/sample-invoices")
def sample_invoices(n: int = Query(3, ge=1, le=10)) -> dict:
    """Return N random invoice filenames from the local Kaggle dataset."""
    if not SAMPLES_ROOT.exists():
        return {"invoices": [], "available": False}

    # Get unique filenames from CSV (cheap, avoid scanning 8K JPGs)
    csv_path = SAMPLES_ROOT / "batch1_1.csv"
    if not csv_path.exists():
        return {"invoices": [], "available": False}

    src_path = str(_PROJECT_ROOT / "src")
    if src_path not in sys.path:
        sys.path.insert(0, src_path)

    from invoice_automation.dataset import load_first_n

    pool = load_first_n(csv_path, n=50)
    chosen = random.sample(pool, min(n, len(pool)))
    return {
        "invoices": [
            {
                "filename": inv.filename,
                "vendor_hint": inv.seller_name,
                "total_hint": str(inv.total_amount),
            }
            for inv in chosen
        ],
        "available": True,
    }
