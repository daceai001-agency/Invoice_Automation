from pathlib import Path
from decimal import Decimal
from datetime import date
import pytest
from invoice_automation.dataset import KaggleInvoice, load_first_n, jpg_to_pdf

SAMPLES_ROOT = Path("samples/invoices")
CSV_PATH = SAMPLES_ROOT / "batch_1" / "batch_1" / "batch1_1.csv"

pytestmark = pytest.mark.skipif(not CSV_PATH.exists(), reason="Kaggle dataset not downloaded")

def test_load_first_invoice_parses_required_fields():
    invoices = load_first_n(CSV_PATH, n=1)
    assert len(invoices) == 1
    inv = invoices[0]
    assert inv.filename.endswith(".jpg")
    assert inv.seller_name  # non-empty
    assert inv.client_name
    assert inv.invoice_number
    assert isinstance(inv.invoice_date, date)
    assert isinstance(inv.total_amount, Decimal)
    assert inv.total_amount > 0

def test_resolve_jpg_path_finds_image():
    invoices = load_first_n(CSV_PATH, n=1)
    p = invoices[0].resolve_jpg_path(SAMPLES_ROOT / "batch_1" / "batch_1")
    assert p.exists()
    assert p.suffix == ".jpg"

def test_jpg_to_pdf_returns_pdf_bytes(tmp_path):
    from PIL import Image
    img_path = tmp_path / "x.jpg"
    Image.new("RGB", (100, 100), "white").save(img_path, "JPEG")
    pdf_bytes = jpg_to_pdf(img_path)
    assert pdf_bytes.startswith(b"%PDF")
    assert len(pdf_bytes) > 100
