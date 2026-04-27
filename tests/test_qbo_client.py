# tests/test_qbo_client.py
from datetime import datetime, timezone, timedelta, date
from decimal import Decimal
from pathlib import Path
import json
import pytest
import responses
from pydantic import SecretStr
from invoice_automation.config import QBOConfig
from invoice_automation.tokens import TokenBundle, FileTokenStorage
from invoice_automation.qbo_client import QBOClient
from invoice_automation.exceptions import QBOAuthError


@pytest.fixture
def config(monkeypatch):
    monkeypatch.setenv("QBO_SANDBOX_CLIENT_ID", "cid")
    monkeypatch.setenv("QBO_SANDBOX_CLIENT_SECRET", "csecret")
    monkeypatch.setenv("QBO_SANDBOX_REALM_ID", "RID")
    monkeypatch.setenv("QBO_ENVIRONMENT", "sandbox")
    return QBOConfig(_env_file=None)


@pytest.fixture
def storage_with_fresh_tokens(tmp_path):
    p = tmp_path / "tok.json"
    storage = FileTokenStorage(p)
    now = datetime.now(timezone.utc)
    storage.save(TokenBundle(
        access_token="ACCESS_TOK", refresh_token="REFRESH_TOK", realm_id="RID",
        access_expires_at=now + timedelta(hours=1),
        refresh_expires_at=now + timedelta(days=100),
    ))
    return storage


@responses.activate
def test_request_builds_url_headers_and_minorversion(config, storage_with_fresh_tokens):
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/companyinfo/RID",
        json={"CompanyInfo": {"Id": "RID", "SyncToken": "0", "CompanyName": "Sandbox Co"}},
        status=200,
    )
    client = QBOClient(config, storage_with_fresh_tokens)
    body = client._request("GET", "companyinfo/RID")
    assert body["CompanyInfo"]["CompanyName"] == "Sandbox Co"

    call = responses.calls[0]
    assert call.request.headers["Authorization"] == "Bearer ACCESS_TOK"
    assert call.request.headers["Accept"] == "application/json"
    assert "minorversion=75" in call.request.url


@responses.activate
def test_request_refreshes_on_401_and_retries(config, storage_with_fresh_tokens):
    # First GET fails 401; refresh succeeds; retry succeeds
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/companyinfo/RID",
        status=401,
    )
    responses.add(
        responses.POST,
        "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer",
        json={
            "access_token": "NEW_ACCESS",
            "refresh_token": "NEW_REFRESH",
            "expires_in": 3600,
            "x_refresh_token_expires_in": 8726400,
        },
        status=200,
    )
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/companyinfo/RID",
        json={"CompanyInfo": {"Id": "RID", "SyncToken": "0", "CompanyName": "OK"}},
        status=200,
    )
    client = QBOClient(config, storage_with_fresh_tokens)
    body = client._request("GET", "companyinfo/RID")
    assert body["CompanyInfo"]["CompanyName"] == "OK"

    # Verify retry used new bearer
    retry_call = responses.calls[2]
    assert retry_call.request.headers["Authorization"] == "Bearer NEW_ACCESS"

    # Verify storage was updated
    reloaded = storage_with_fresh_tokens.load()
    assert reloaded.access_token == "NEW_ACCESS"
    assert reloaded.refresh_token == "NEW_REFRESH"

@responses.activate
def test_request_raises_when_refresh_fails(config, storage_with_fresh_tokens):
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/companyinfo/RID",
        status=401,
    )
    responses.add(
        responses.POST,
        "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer",
        json={"error": "invalid_grant"},
        status=400,
    )
    client = QBOClient(config, storage_with_fresh_tokens)
    with pytest.raises(QBOAuthError):
        client._request("GET", "companyinfo/RID")

@responses.activate
def test_request_does_not_loop_on_repeated_401(config, storage_with_fresh_tokens):
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/companyinfo/RID",
        status=401,
    )
    responses.add(
        responses.POST,
        "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer",
        json={
            "access_token": "NEW", "refresh_token": "NEWR",
            "expires_in": 3600, "x_refresh_token_expires_in": 8726400,
        },
        status=200,
    )
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/companyinfo/RID",
        status=401,
    )
    client = QBOClient(config, storage_with_fresh_tokens)
    with pytest.raises(QBOAuthError):
        client._request("GET", "companyinfo/RID")


# ---------------------------------------------------------------------------
# Task 10: get_company_info, get_vendor, find_vendor
# ---------------------------------------------------------------------------

@responses.activate
def test_get_company_info(config, storage_with_fresh_tokens):
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/companyinfo/RID",
        json={"CompanyInfo": {"Id": "RID", "SyncToken": "0", "CompanyName": "Sandbox Co"}},
        status=200,
    )
    info = QBOClient(config, storage_with_fresh_tokens).get_company_info()
    assert info.company_name == "Sandbox Co"

@responses.activate
def test_get_vendor(config, storage_with_fresh_tokens):
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/vendor/42",
        json={"Vendor": {"Id": "42", "SyncToken": "0", "DisplayName": "Acme", "Active": True}},
        status=200,
    )
    v = QBOClient(config, storage_with_fresh_tokens).get_vendor("42")
    assert v.display_name == "Acme"

@responses.activate
def test_find_vendor_returns_match(config, storage_with_fresh_tokens):
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/query",
        json={"QueryResponse": {"Vendor": [{"Id": "1", "SyncToken": "0", "DisplayName": "Acme", "Active": True}]}},
        status=200,
    )
    v = QBOClient(config, storage_with_fresh_tokens).find_vendor("Acme")
    assert v is not None and v.display_name == "Acme"
    # Verify the query string
    assert "select%20%2A%20from%20Vendor%20where%20DisplayName%20%3D%20%27Acme%27" in responses.calls[0].request.url

@responses.activate
def test_find_vendor_returns_none(config, storage_with_fresh_tokens):
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/query",
        json={"QueryResponse": {}},
        status=200,
    )
    assert QBOClient(config, storage_with_fresh_tokens).find_vendor("Nope") is None

@responses.activate
def test_find_vendor_escapes_single_quotes(config, storage_with_fresh_tokens):
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/query",
        json={"QueryResponse": {}},
        status=200,
    )
    QBOClient(config, storage_with_fresh_tokens).find_vendor("O'Brien")
    # Doubled single-quote in query (URL-encoded as %27%27)
    assert "O%27%27Brien" in responses.calls[0].request.url


# ---------------------------------------------------------------------------
# Task 11: create_vendor + find_or_create_vendor
# ---------------------------------------------------------------------------

@responses.activate
def test_create_vendor_posts_correct_body(config, storage_with_fresh_tokens):
    responses.add(
        responses.POST,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/vendor",
        json={"Vendor": {"Id": "100", "SyncToken": "0", "DisplayName": "Acme",
                         "PrimaryEmailAddr": {"Address": "a@b.com"}, "Active": True}},
        status=200,
    )
    v = QBOClient(config, storage_with_fresh_tokens).create_vendor("Acme", primary_email="a@b.com")
    assert v.id == "100"
    body = json.loads(responses.calls[0].request.body)
    assert body == {"DisplayName": "Acme", "PrimaryEmailAddr": {"Address": "a@b.com"}}

@responses.activate
def test_find_or_create_returns_existing(config, storage_with_fresh_tokens):
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/query",
        json={"QueryResponse": {"Vendor": [{"Id": "5", "SyncToken": "0", "DisplayName": "Acme", "Active": True}]}},
        status=200,
    )
    v = QBOClient(config, storage_with_fresh_tokens).find_or_create_vendor("Acme")
    assert v.id == "5"
    # No POST should have happened
    posts = [c for c in responses.calls if c.request.method == "POST"]
    assert len(posts) == 0

@responses.activate
def test_find_or_create_creates_when_missing(config, storage_with_fresh_tokens):
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/query",
        json={"QueryResponse": {}},
        status=200,
    )
    responses.add(
        responses.POST,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/vendor",
        json={"Vendor": {"Id": "200", "SyncToken": "0", "DisplayName": "New", "Active": True}},
        status=200,
    )
    v = QBOClient(config, storage_with_fresh_tokens).find_or_create_vendor("New")
    assert v.id == "200"


# ---------------------------------------------------------------------------
# Task 12: list_expense_accounts, create_bill, get_bill, list_unpaid_bills
# ---------------------------------------------------------------------------

@responses.activate
def test_list_expense_accounts(config, storage_with_fresh_tokens):
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/query",
        json={"QueryResponse": {"Account": [
            {"Id": "60", "SyncToken": "0", "Name": "Office Supplies", "AccountType": "Expense", "Active": True},
            {"Id": "61", "SyncToken": "0", "Name": "Travel", "AccountType": "Expense", "Active": True},
        ]}},
        status=200,
    )
    accounts = QBOClient(config, storage_with_fresh_tokens).list_expense_accounts()
    assert [a.name for a in accounts] == ["Office Supplies", "Travel"]

@responses.activate
def test_create_bill_posts_correct_body(config, storage_with_fresh_tokens):
    responses.add(
        responses.POST,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/bill",
        json={"Bill": {
            "Id": "100", "SyncToken": "0",
            "VendorRef": {"value": "50"}, "TxnDate": "2026-04-27",
            "TotalAmt": 123.45, "Balance": 123.45,
            "Line": [{"Amount": 123.45, "DetailType": "AccountBasedExpenseLineDetail",
                      "Description": "x",
                      "AccountBasedExpenseLineDetail": {"AccountRef": {"value": "60"}}}],
        }},
        status=200,
    )
    bill = QBOClient(config, storage_with_fresh_tokens).create_bill(
        vendor_id="50", account_id="60", total_amount=Decimal("123.45"),
        txn_date=date(2026, 4, 27), line_description="x",
    )
    assert bill.id == "100"
    body = json.loads(responses.calls[0].request.body)
    assert body["VendorRef"]["value"] == "50"
    assert body["TxnDate"] == "2026-04-27"
    assert body["CurrencyRef"]["value"] == "USD"
    assert body["Line"][0]["Amount"] == "123.45"
    assert body["Line"][0]["AccountBasedExpenseLineDetail"]["AccountRef"]["value"] == "60"

@responses.activate
def test_get_bill(config, storage_with_fresh_tokens):
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/bill/100",
        json={"Bill": {"Id": "100", "SyncToken": "0", "VendorRef": {"value": "50"},
                       "TxnDate": "2026-04-27", "TotalAmt": 123.45, "Balance": 123.45, "Line": []}},
        status=200,
    )
    b = QBOClient(config, storage_with_fresh_tokens).get_bill("100")
    assert b.id == "100"

@responses.activate
def test_list_unpaid_bills(config, storage_with_fresh_tokens):
    responses.add(
        responses.GET,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/query",
        json={"QueryResponse": {"Bill": [
            {"Id": "100", "SyncToken": "0", "VendorRef": {"value": "50"}, "TxnDate": "2026-04-27",
             "TotalAmt": 100, "Balance": 100, "Line": []},
        ]}},
        status=200,
    )
    bills = QBOClient(config, storage_with_fresh_tokens).list_unpaid_bills()
    assert len(bills) == 1 and bills[0].balance == Decimal("100")


# ---------------------------------------------------------------------------
# Task 13: upload_attachment
# ---------------------------------------------------------------------------

@responses.activate
def test_upload_attachment_builds_multipart(config, storage_with_fresh_tokens):
    responses.add(
        responses.POST,
        "https://sandbox-quickbooks.api.intuit.com/v3/company/RID/upload",
        json={"AttachableResponse": [{"Attachable": {
            "Id": "9", "FileName": "test.pdf", "ContentType": "application/pdf",
            "AttachableRef": [{"EntityRef": {"type": "Bill", "value": "100"}}],
        }}]},
        status=200,
    )
    pdf_bytes = b"%PDF-1.4\n...fake..."
    a = QBOClient(config, storage_with_fresh_tokens).upload_attachment(
        file_bytes=pdf_bytes, filename="test.pdf",
        content_type="application/pdf", attach_to=("Bill", "100"),
    )
    assert a.id == "9"
    assert a.attached_entity == ("Bill", "100")

    body_bytes = responses.calls[0].request.body
    body_text = body_bytes.decode("latin-1")  # tolerate binary in PDF bytes
    assert 'name="file_metadata_01"' in body_text
    assert 'name="file_content_01"' in body_text
    assert "Content-Type: application/json" in body_text
    assert "Content-Type: application/pdf" in body_text
    assert '"FileName": "test.pdf"' in body_text
    assert '"AttachableRef"' in body_text
    assert '"type": "Bill"' in body_text
    assert '"value": "100"' in body_text
