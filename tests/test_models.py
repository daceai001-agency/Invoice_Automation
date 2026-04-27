from datetime import date
from decimal import Decimal
from invoice_automation.models import CompanyInfo, Vendor, Account, Bill, BillLine, Attachable

def test_company_info_parses_qbo_payload():
    payload = {
        "CompanyName": "Sandbox Co",
        "LegalName": "Sandbox Co LLC",
        "Country": "US",
        "Id": "1",
        "SyncToken": "0",
        "MetaData": {"CreateTime": "2026-04-27T01:13:16-07:00"},
    }
    info = CompanyInfo.model_validate(payload)
    assert info.company_name == "Sandbox Co"
    assert info.legal_name == "Sandbox Co LLC"
    assert info.country == "US"
    assert info.id == "1"
    assert info.sync_token == "0"


def test_vendor_parses_qbo_payload():
    payload = {
        "Id": "42", "SyncToken": "1", "DisplayName": "Acme",
        "PrimaryEmailAddr": {"Address": "a@b.com"}, "Active": True,
    }
    v = Vendor.model_validate(payload)
    assert v.id == "42"
    assert v.display_name == "Acme"
    assert v.primary_email == "a@b.com"
    assert v.active is True

def test_vendor_handles_missing_email():
    payload = {"Id": "42", "SyncToken": "0", "DisplayName": "Acme", "Active": True}
    v = Vendor.model_validate(payload)
    assert v.primary_email is None

def test_vendor_to_create_payload():
    v = Vendor(display_name="Acme", primary_email="a@b.com")
    assert v.to_create_payload() == {
        "DisplayName": "Acme",
        "PrimaryEmailAddr": {"Address": "a@b.com"},
    }

def test_vendor_to_create_payload_no_email():
    v = Vendor(display_name="Acme")
    assert v.to_create_payload() == {"DisplayName": "Acme"}


def test_account_parses():
    payload = {
        "Id": "60", "SyncToken": "0", "Name": "Office Supplies",
        "AccountType": "Expense", "Classification": "Expense", "Active": True,
    }
    a = Account.model_validate(payload)
    assert a.id == "60"
    assert a.name == "Office Supplies"
    assert a.account_type == "Expense"
    assert a.active is True

def test_bill_parses():
    payload = {
        "Id": "100", "SyncToken": "0",
        "VendorRef": {"value": "50", "name": "Acme"},
        "TxnDate": "2026-04-27",
        "TotalAmt": 123.45,
        "Balance": 123.45,
        "CurrencyRef": {"value": "USD"},
        "Line": [{
            "Id": "1", "Amount": 123.45, "DetailType": "AccountBasedExpenseLineDetail",
            "Description": "Office stuff",
            "AccountBasedExpenseLineDetail": {"AccountRef": {"value": "60"}},
        }],
    }
    b = Bill.model_validate(payload)
    assert b.id == "100"
    assert b.vendor_id == "50"
    assert b.txn_date == date(2026, 4, 27)
    assert b.total_amount == Decimal("123.45")
    assert b.balance == Decimal("123.45")
    assert b.lines[0].account_id == "60"
    assert b.lines[0].amount == Decimal("123.45")
    assert b.lines[0].description == "Office stuff"

def test_bill_to_create_payload():
    payload = Bill.to_create_payload(
        vendor_id="50", account_id="60",
        total_amount=Decimal("123.45"), txn_date=date(2026, 4, 27),
        line_description="Office stuff", currency_ref="USD", private_note=None,
    )
    assert payload == {
        "VendorRef": {"value": "50"},
        "TxnDate": "2026-04-27",
        "CurrencyRef": {"value": "USD"},
        "Line": [{
            "Amount": "123.45",
            "DetailType": "AccountBasedExpenseLineDetail",
            "Description": "Office stuff",
            "AccountBasedExpenseLineDetail": {"AccountRef": {"value": "60"}},
        }],
    }

def test_bill_to_create_payload_with_private_note():
    payload = Bill.to_create_payload(
        vendor_id="50", account_id="60",
        total_amount=Decimal("10.00"), txn_date=date(2026, 4, 27),
        line_description="x", currency_ref="USD", private_note="uuid-abc",
    )
    assert payload["PrivateNote"] == "uuid-abc"

def test_attachable_parses():
    payload = {
        "Id": "9", "FileName": "test.pdf", "ContentType": "application/pdf",
        "AttachableRef": [{"EntityRef": {"type": "Bill", "value": "100"}}],
    }
    a = Attachable.model_validate(payload)
    assert a.id == "9"
    assert a.filename == "test.pdf"
    assert a.content_type == "application/pdf"
    assert a.attached_entity == ("Bill", "100")


def test_extracted_invoice_basic():
    from invoice_automation.models import ExtractedInvoice
    from datetime import date
    from decimal import Decimal
    e = ExtractedInvoice(
        vendor_name="Acme Co",
        invoice_number="INV-001",
        invoice_date=date(2026, 4, 27),
        total_amount=Decimal("123.45"),
    )
    assert e.vendor_name == "Acme Co"
    assert e.currency == "USD"  # default
    assert e.confidence == 1.0  # default
    assert e.due_date is None
    assert e.description is None

def test_extracted_invoice_round_trip_json():
    from invoice_automation.models import ExtractedInvoice
    from datetime import date
    from decimal import Decimal
    e = ExtractedInvoice(
        vendor_name="Acme",
        invoice_number="123",
        invoice_date=date(2026, 1, 1),
        due_date=date(2026, 2, 1),
        total_amount=Decimal("99.99"),
        currency="EUR",
        description="Stuff",
        confidence=0.85,
    )
    blob = e.model_dump_json()
    restored = ExtractedInvoice.model_validate_json(blob)
    assert restored == e
