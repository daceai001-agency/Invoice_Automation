#!/usr/bin/env python3
"""End-to-end demo: load one Kaggle invoice → post into QBO sandbox with attached PDF.

Run with: uv run python scripts/demo_kaggle_to_qbo.py
Requires: scripts/authorize.py has been run (so .qbo_tokens.json exists).
"""
from __future__ import annotations
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from invoice_automation.config import QBOConfig
from invoice_automation.tokens import FileTokenStorage
from invoice_automation.qbo_client import QBOClient
from invoice_automation.dataset import load_first_n, jpg_to_pdf

CSV_PATH = ROOT / "samples/invoices/batch_1/batch_1/batch1_1.csv"
SEARCH_ROOT = ROOT / "samples/invoices/batch_1/batch_1"
TOKEN_PATH = ROOT / ".qbo_tokens.json"


def main() -> int:
    if not TOKEN_PATH.exists():
        print(f"ERROR: {TOKEN_PATH} missing — run scripts/authorize.py first")
        return 1
    if not CSV_PATH.exists():
        print(f"ERROR: {CSV_PATH} missing — re-download Kaggle dataset")
        return 1

    invoices = load_first_n(CSV_PATH, n=1)
    if not invoices:
        print("ERROR: no usable invoices in CSV")
        return 1
    inv = invoices[0]
    print(f"Loaded: {inv.filename} — seller={inv.seller_name!r} total={inv.total_amount}")

    client = QBOClient(QBOConfig(), FileTokenStorage(TOKEN_PATH))

    # Step 1: vendor
    vendor = client.find_or_create_vendor(inv.seller_name)
    print(f"Vendor:  {vendor.id} — {vendor.display_name}")

    # Step 2: pick first expense account
    accounts = client.list_expense_accounts()
    if not accounts:
        print("ERROR: no expense accounts in sandbox"); return 1
    account = accounts[0]
    print(f"Account: {account.id} — {account.name}")

    # Step 3: create bill matching the label data
    bill = client.create_bill(
        vendor_id=vendor.id, account_id=account.id,
        total_amount=inv.total_amount, txn_date=inv.invoice_date,
        line_description=f"{inv.invoice_number} — {inv.client_name}",
        private_note=f"kaggle-demo:{inv.filename}",
    )
    print(f"Bill:    {bill.id} — total={bill.total_amount}")

    # Step 4: attach the actual JPG (converted to PDF)
    jpg_path = inv.resolve_jpg_path(SEARCH_ROOT)
    pdf_bytes = jpg_to_pdf(jpg_path)
    pdf_filename = jpg_path.with_suffix(".pdf").name
    attach = client.upload_attachment(
        file_bytes=pdf_bytes, filename=pdf_filename,
        content_type="application/pdf", attach_to=("Bill", bill.id),
    )
    print(f"Attach:  {attach.id} — {attach.filename}")

    print(f"\n✅ View in sandbox: https://app.sandbox.qbo.intuit.com/app/bill?txnId={bill.id}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
