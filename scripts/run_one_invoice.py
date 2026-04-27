#!/usr/bin/env python3
"""End-to-end pipeline run for ONE Kaggle invoice.

Runs the full production flow on a single invoice:
  1. Load JPG from local Kaggle dataset
  2. OpenAI extracts structured fields from the image
  3. Convert JPG to PDF
  4. find_or_create vendor in QBO (using extracted vendor name)
  5. Pick an expense account (default: first one)
  6. Create QBO Bill from extracted fields
  7. Attach the PDF to the bill
  8. Print sandbox URL + side-by-side comparison vs ground truth

Run with: uv run python scripts/run_one_invoice.py [filename]
  (filename defaults to the 2nd Kaggle invoice; ground truth is loaded for
   visibility comparison only — the pipeline itself uses only extracted data)
"""
from __future__ import annotations
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from invoice_automation.config import QBOConfig
from invoice_automation.openai_config import OpenAIConfig
from invoice_automation.tokens import FileTokenStorage
from invoice_automation.qbo_client import QBOClient
from invoice_automation.extraction import OpenAIExtractor
from invoice_automation.dataset import load_first_n, jpg_to_pdf

CSV_PATH = ROOT / "samples/invoices/batch_1/batch_1/batch1_1.csv"
SEARCH_ROOT = ROOT / "samples/invoices/batch_1/batch_1"
TOKEN_PATH = ROOT / ".qbo_tokens.json"


def _section(title: str) -> None:
    print(f"\n\033[1;36m━━━ {title} ━━━\033[0m")


def main() -> int:
    if not TOKEN_PATH.exists():
        print(f"ERROR: {TOKEN_PATH} missing — run scripts/authorize.py first")
        return 1
    if not CSV_PATH.exists():
        print(f"ERROR: {CSV_PATH} missing")
        return 1

    # Pick which invoice — default to second one (first was used in earlier demo)
    target_filename = sys.argv[1] if len(sys.argv) > 1 else None

    # ----------- Load ground truth (for comparison only) -----------
    _section("1. Load invoice from local Kaggle dataset")
    invoices = load_first_n(CSV_PATH, n=10)
    if target_filename:
        gt = next((i for i in invoices if i.filename == target_filename), None)
        if gt is None:
            print(f"ERROR: {target_filename} not in first 10 rows of CSV")
            return 1
    else:
        gt = invoices[1]  # second one (the demo used the first)
    jpg_path = gt.resolve_jpg_path(SEARCH_ROOT)
    image_bytes = jpg_path.read_bytes()
    print(f"  File:           {gt.filename}")
    print(f"  Size:           {len(image_bytes):,} bytes")
    print(f"  Ground truth:   vendor={gt.seller_name!r}  invoice#={gt.invoice_number!r}  date={gt.invoice_date}  total=${gt.total_amount}")

    # ----------- Extract with OpenAI -----------
    _section("2. OpenAI extraction (gpt-4o-mini, vision + structured output)")
    extractor = OpenAIExtractor(OpenAIConfig())
    t0 = time.time()
    extracted = extractor.extract(image_bytes, image_format="image/jpeg")
    elapsed = time.time() - t0
    print(f"  Extracted in:   {elapsed:.1f}s")
    print(f"  vendor_name:    {extracted.vendor_name!r}")
    print(f"  invoice_number: {extracted.invoice_number!r}")
    print(f"  invoice_date:   {extracted.invoice_date}")
    print(f"  due_date:       {extracted.due_date}")
    print(f"  total_amount:   ${extracted.total_amount} {extracted.currency}")
    print(f"  description:    {extracted.description!r}")
    print(f"  confidence:     {extracted.confidence}")

    # ----------- Side-by-side comparison -----------
    _section("3. Extracted vs ground-truth comparison")
    fields = [
        ("vendor_name",    gt.seller_name,                extracted.vendor_name),
        ("invoice_number", gt.invoice_number,             extracted.invoice_number),
        ("invoice_date",   gt.invoice_date.isoformat(),  extracted.invoice_date.isoformat()),
        ("total_amount",   str(gt.total_amount),          str(extracted.total_amount)),
    ]
    for name, ground, pred in fields:
        match = (str(ground).strip().lower() == str(pred).strip().lower())
        sym = "\033[1;32m✓\033[0m" if match else "\033[1;33m✗\033[0m"
        print(f"  {sym} {name:18s}  GT: {ground!r:40s}  Extracted: {pred!r}")

    # ----------- Convert to PDF -----------
    _section("4. Convert JPG → PDF")
    pdf_bytes = jpg_to_pdf(jpg_path)
    pdf_filename = jpg_path.with_suffix(".pdf").name
    print(f"  PDF size:       {len(pdf_bytes):,} bytes  ({pdf_filename})")

    # ----------- QBO posting -----------
    _section("5. QBO: find or create vendor (using EXTRACTED name)")
    qbo = QBOClient(QBOConfig(), FileTokenStorage(TOKEN_PATH))
    vendor = qbo.find_or_create_vendor(extracted.vendor_name)
    print(f"  Vendor:  id={vendor.id}  display_name={vendor.display_name!r}")

    _section("6. QBO: pick expense account")
    accounts = qbo.list_expense_accounts()
    if not accounts:
        print("  ERROR: no expense accounts in sandbox")
        return 1
    account = accounts[0]
    print(f"  Account: id={account.id}  name={account.name!r}")

    _section("7. QBO: create bill from extracted data")
    bill = qbo.create_bill(
        vendor_id=vendor.id,
        account_id=account.id,
        total_amount=extracted.total_amount,
        txn_date=extracted.invoice_date,
        line_description=(extracted.description or extracted.invoice_number or "auto"),
        currency_ref=extracted.currency,
        private_note=f"kaggle-pipeline:{gt.filename}",
    )
    print(f"  Bill:    id={bill.id}  total=${bill.total_amount}  date={bill.txn_date}")

    _section("8. QBO: attach PDF")
    attach = qbo.upload_attachment(
        file_bytes=pdf_bytes,
        filename=pdf_filename,
        content_type="application/pdf",
        attach_to=("Bill", bill.id),
    )
    print(f"  Attachment: id={attach.id}  filename={attach.filename!r}")

    _section("✅ Pipeline complete")
    print(f"  View bill in sandbox UI:")
    print(f"    https://app.sandbox.qbo.intuit.com/app/bill?txnId={bill.id}")
    print()
    return 0


if __name__ == "__main__":
    sys.exit(main())
