"""Tests for the FastAPI backend (invoice_automation.api).

All QBO and OpenAI calls are mocked via FastAPI dependency overrides so that
no real network traffic is made during unit tests.
"""
from __future__ import annotations

from datetime import date
from decimal import Decimal
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from invoice_automation.api.app import app
from invoice_automation.api.deps import get_extractor, get_qbo_client
from invoice_automation.models import (
    Account,
    Attachable,
    Bill,
    BillLine,
    ExtractedInvoice,
    Vendor,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_fake_qbo():
    """Return a MagicMock that quacks like QBOClient."""
    qbo = MagicMock()

    # find_or_create_vendor → Vendor
    qbo.find_or_create_vendor.return_value = Vendor.model_validate(
        {"Id": "63", "SyncToken": "0", "DisplayName": "Test Vendor", "Active": True}
    )

    # list_expense_accounts → [Account]
    qbo.list_expense_accounts.return_value = [
        Account.model_validate(
            {"Id": "69", "SyncToken": "0", "Name": "Office Expense",
             "AccountType": "Expense", "Active": True}
        )
    ]

    # create_bill → Bill
    qbo.create_bill.return_value = Bill.model_validate({
        "Id": "150",
        "SyncToken": "0",
        "VendorRef": {"value": "63"},
        "TxnDate": "2021-02-23",
        "TotalAmt": "232.95",
        "Balance": "232.95",
        "Line": [],
    })

    # upload_attachment → Attachable
    qbo.upload_attachment.return_value = Attachable.model_validate({
        "Id": "1567892",
        "FileName": "batch1-0494.pdf",
        "ContentType": "application/pdf",
    })

    # QBO token realm for sandbox URL construction
    qbo._tokens = MagicMock()
    qbo._tokens.realm_id = "12345"

    # Vendor list query
    qbo._query.return_value = {
        "QueryResponse": {
            "Vendor": [
                {"Id": "60", "DisplayName": "Bob's Burger Joint"},
                {"Id": "63", "DisplayName": "Test Vendor"},
            ]
        }
    }

    # Posted-bills _request
    qbo._request.return_value = {
        "QueryResponse": {
            "Bill": [
                {
                    "Id": "150",
                    "VendorRef": {"value": "63"},
                    "TotalAmt": "232.95",
                    "TxnDate": "2021-02-23",
                    "PrivateNote": "kaggle-pipeline:batch1-0494.jpg",
                }
            ]
        }
    }

    return qbo


def _make_fake_extractor():
    extractor = MagicMock()
    extractor.extract.return_value = ExtractedInvoice(
        vendor_name="Nguyen-Roach",
        invoice_number="84652373",
        invoice_date=date(2021, 2, 23),
        due_date=None,
        total_amount=Decimal("232.95"),
        currency="USD",
        description="Test invoice",
        confidence=0.95,
    )
    return extractor


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture()
def client_no_deps():
    """TestClient with all real dependencies cleared (no overrides)."""
    app.dependency_overrides.clear()
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture()
def client_with_mocks():
    """TestClient with both QBO and extractor mocked."""
    fake_qbo = _make_fake_qbo()
    fake_ext = _make_fake_extractor()
    app.dependency_overrides[get_qbo_client] = lambda: fake_qbo
    app.dependency_overrides[get_extractor] = lambda: fake_ext
    with TestClient(app) as c:
        yield c, fake_qbo, fake_ext
    app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------

def test_health(client_no_deps):
    resp = client_no_deps.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    assert body["version"] == "0.1.0"


# ---------------------------------------------------------------------------
# Inbox
# ---------------------------------------------------------------------------

def test_inbox_default_limit(client_no_deps):
    resp = client_no_deps.get("/api/inbox")
    assert resp.status_code == 200
    body = resp.json()
    assert "invoices" in body
    assert "total" in body
    assert body["total"] == len(body["invoices"])
    assert body["total"] <= 50


def test_inbox_custom_limit(client_no_deps):
    resp = client_no_deps.get("/api/inbox?limit=3")
    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] == 3
    assert len(body["invoices"]) == 3


def test_inbox_item_shape(client_no_deps):
    resp = client_no_deps.get("/api/inbox?limit=1")
    assert resp.status_code == 200
    item = resp.json()["invoices"][0]
    assert "filename" in item
    assert "ground_truth" in item
    gt = item["ground_truth"]
    for field in ("vendor_name", "invoice_number", "invoice_date", "total_amount"):
        assert field in gt, f"Missing field {field!r} in ground_truth"


def test_inbox_limit_zero_rejected(client_no_deps):
    """limit < 1 should be rejected by the Query validator."""
    resp = client_no_deps.get("/api/inbox?limit=0")
    assert resp.status_code == 422


# ---------------------------------------------------------------------------
# Extract
# ---------------------------------------------------------------------------

def test_extract_returns_fields(client_with_mocks):
    client, _, fake_ext = client_with_mocks
    resp = client.post("/api/extract/batch1-0001.jpg")
    assert resp.status_code == 200
    body = resp.json()
    assert body["filename"] == "batch1-0001.jpg"
    assert body["extracted"]["vendor_name"] == "Nguyen-Roach"
    assert body["extracted"]["invoice_number"] == "84652373"
    assert body["extracted"]["confidence"] == 0.95
    assert isinstance(body["elapsed_seconds"], float)
    # Verify extractor was actually called
    fake_ext.extract.assert_called_once()


def test_extract_unknown_file_404(client_with_mocks):
    client, _, _ = client_with_mocks
    resp = client.post("/api/extract/nonexistent-file.jpg")
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# Post
# ---------------------------------------------------------------------------

def test_post_creates_bill(client_with_mocks):
    client, fake_qbo, _ = client_with_mocks
    payload = {
        "filename": "batch1-0001.jpg",
        "extracted": {
            "vendor_name": "Nguyen-Roach",
            "invoice_number": "84652373",
            "invoice_date": "2021-02-23",
            "due_date": None,
            "total_amount": "232.95",
            "currency": "USD",
            "description": "Test invoice",
            "confidence": 0.95,
        },
        "account_id": "69",
    }
    resp = client.post("/api/post", json=payload)
    assert resp.status_code == 200
    body = resp.json()
    assert body["bill_id"] == "150"
    assert body["vendor_id"] == "63"
    assert body["attachment_id"] == "1567892"
    assert "sandbox.qbo.intuit.com" in body["sandbox_url"]
    # Verify QBO calls
    fake_qbo.find_or_create_vendor.assert_called_once_with("Nguyen-Roach")
    fake_qbo.create_bill.assert_called_once()
    fake_qbo.upload_attachment.assert_called_once()


def test_post_picks_first_account_when_none_given(client_with_mocks):
    client, fake_qbo, _ = client_with_mocks
    payload = {
        "filename": "batch1-0001.jpg",
        "extracted": {
            "vendor_name": "Nguyen-Roach",
            "invoice_number": "84652373",
            "invoice_date": "2021-02-23",
            "total_amount": "232.95",
            "currency": "USD",
            "confidence": 0.95,
        },
        # no account_id
    }
    resp = client.post("/api/post", json=payload)
    assert resp.status_code == 200
    fake_qbo.list_expense_accounts.assert_called_once()


def test_post_bad_date_422(client_with_mocks):
    client, _, _ = client_with_mocks
    payload = {
        "filename": "batch1-0001.jpg",
        "extracted": {
            "vendor_name": "Acme",
            "invoice_date": "not-a-date",
            "total_amount": "100.00",
            "confidence": 0.9,
        },
    }
    resp = client.post("/api/post", json=payload)
    assert resp.status_code == 422


# ---------------------------------------------------------------------------
# QBO routes
# ---------------------------------------------------------------------------

def test_qbo_vendors(client_with_mocks):
    client, _, _ = client_with_mocks
    resp = client.get("/api/qbo/vendors")
    assert resp.status_code == 200
    body = resp.json()
    assert "vendors" in body
    assert len(body["vendors"]) >= 1
    assert body["vendors"][0]["id"] == "60"
    assert body["vendors"][0]["display_name"] == "Bob's Burger Joint"


def test_qbo_accounts(client_with_mocks):
    client, _, _ = client_with_mocks
    resp = client.get("/api/qbo/accounts")
    assert resp.status_code == 200
    body = resp.json()
    assert "accounts" in body
    assert len(body["accounts"]) >= 1
    assert body["accounts"][0]["id"] == "69"
    assert body["accounts"][0]["display_name"] == "Office Expense"


def test_qbo_posted_bills(client_with_mocks):
    client, _, _ = client_with_mocks
    resp = client.get("/api/qbo/posted-bills")
    assert resp.status_code == 200
    body = resp.json()
    assert "bills" in body
    assert len(body["bills"]) == 1
    bill = body["bills"][0]
    assert bill["bill_id"] == "150"
    assert bill["vendor_id"] == "63"
    assert bill["private_note"].startswith("kaggle-pipeline:")


# ---------------------------------------------------------------------------
# Files
# ---------------------------------------------------------------------------

def test_file_serve_real_jpg(client_no_deps):
    """Serves an actual JPG from the samples directory."""
    resp = client_no_deps.get("/api/file/batch1-0001.jpg")
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("image/jpeg")
    assert resp.headers.get("cache-control") == "max-age=3600"
    # Should have some content
    assert len(resp.content) > 0


def test_file_serve_not_found(client_no_deps):
    resp = client_no_deps.get("/api/file/definitely-does-not-exist.jpg")
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# CORS headers
# ---------------------------------------------------------------------------

def test_cors_allowed_origin(client_no_deps):
    resp = client_no_deps.options(
        "/api/health",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )
    # CORS middleware should echo back the allowed origin
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:3000"
