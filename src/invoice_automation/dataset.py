from __future__ import annotations
import csv
import io
import json
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from PIL import Image


@dataclass
class KaggleInvoice:
    """One row from the Kaggle ground-truth CSV."""
    filename: str          # e.g. "batch1-0494.jpg"
    seller_name: str       # vendor (the one we owe)
    client_name: str       # buyer (us)
    invoice_number: str
    invoice_date: date
    total_amount: Decimal
    raw_json: dict         # full parsed Json Data field

    def resolve_jpg_path(self, search_root: Path) -> Path:
        """Find the JPG anywhere under search_root recursively."""
        matches = list(search_root.rglob(self.filename))
        if not matches:
            raise FileNotFoundError(f"{self.filename} not found under {search_root}")
        return matches[0]


def _parse_decimal(s: str) -> Decimal:
    """Kaggle uses '232.95' or '232,95' — handle both."""
    s = (s or "0").replace(",", ".").strip()
    try:
        return Decimal(s)
    except InvalidOperation:
        return Decimal("0")


def _parse_date(s: str) -> date:
    """Kaggle dates are MM/DD/YYYY in the JSON labels."""
    return datetime.strptime(s, "%m/%d/%Y").date()


def load_first_n(csv_path: Path, n: int) -> list[KaggleInvoice]:
    """Load the first N invoices from a Kaggle CSV file."""
    csv.field_size_limit(2**24)  # 16 MB
    out: list[KaggleInvoice] = []
    with csv_path.open(encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            if len(out) >= n:
                break
            try:
                parsed = json.loads(row["Json Data"])
                inv_data = parsed["invoice"]
                sub_data = parsed["subtotal"]
                out.append(KaggleInvoice(
                    filename=row["File Name"],
                    seller_name=inv_data.get("seller_name", "").strip(),
                    client_name=inv_data.get("client_name", "").strip(),
                    invoice_number=inv_data.get("invoice_number", "").strip(),
                    invoice_date=_parse_date(inv_data.get("invoice_date", "01/01/2000")),
                    total_amount=_parse_decimal(sub_data.get("total", "0")),
                    raw_json=parsed,
                ))
            except (KeyError, json.JSONDecodeError, ValueError):
                continue  # skip malformed rows
    return out


def jpg_to_pdf(jpg_path: Path) -> bytes:
    """Convert a JPG image to single-page PDF bytes."""
    img = Image.open(jpg_path)
    if img.mode != "RGB":
        img = img.convert("RGB")
    buf = io.BytesIO()
    img.save(buf, format="PDF", resolution=300.0)
    return buf.getvalue()
