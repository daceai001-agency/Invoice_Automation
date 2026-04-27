# tests/test_qbo_integration.py
from datetime import datetime, timezone, date
from decimal import Decimal
from pathlib import Path
import pytest
from invoice_automation.config import QBOConfig
from invoice_automation.tokens import FileTokenStorage
from invoice_automation.qbo_client import QBOClient

TOKEN_PATH = Path(".qbo_tokens.json")
pytestmark = [
    pytest.mark.integration,
    pytest.mark.skipif(not TOKEN_PATH.exists(), reason="Run scripts/authorize.py first"),
]

@pytest.fixture
def client():
    return QBOClient(QBOConfig(), FileTokenStorage(TOKEN_PATH))

def test_full_bill_round_trip(client):
    # 1. Read: company info works
    info = client.get_company_info()
    assert info.company_name

    # 2. Vendor: timestamped name to avoid collision with prior runs
    # Replace colons with dashes — QBO rejects colons in DisplayName
    name = f"IA-Test-{datetime.now(timezone.utc).isoformat(timespec='seconds').replace(':', '-')}"
    vendor = client.find_or_create_vendor(name, primary_email="test@example.com")
    assert vendor.id is not None
    assert vendor.display_name == name

    # 3. Pick first expense account
    accounts = client.list_expense_accounts()
    assert accounts, "Sandbox should have at least one expense account"
    account = accounts[0]

    # 4. Create bill
    bill = client.create_bill(
        vendor_id=vendor.id, account_id=account.id,
        total_amount=Decimal("123.45"), txn_date=date.today(),
        line_description="integration test",
    )
    assert bill.id is not None
    assert bill.total_amount == Decimal("123.45")

    # 5. Attach a tiny PDF
    pdf = b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"
    attach = client.upload_attachment(
        file_bytes=pdf, filename="integration.pdf",
        content_type="application/pdf", attach_to=("Bill", bill.id),
    )
    assert attach.id is not None
    assert attach.attached_entity == ("Bill", bill.id)

    # 6. Round-trip: fetch bill back, verify
    fetched = client.get_bill(bill.id)
    assert fetched.total_amount == Decimal("123.45")
    assert fetched.lines[0].account_id == account.id

    # 7. Bill appears in unpaid list
    unpaid = client.list_unpaid_bills()
    assert bill.id in {b.id for b in unpaid}

    print(f"\n✅ Bill {bill.id} created in sandbox — view at:")
    print(f"   https://app.sandbox.qbo.intuit.com/app/bill?txnId={bill.id}")
