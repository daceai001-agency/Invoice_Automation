"""Tests for the new API endpoints (audit, archive, approvals, payments).

All external dependencies (QBO, extractor, audit_log, approval_store) are
mocked via FastAPI dependency overrides so no real I/O or network calls are made.
"""
from __future__ import annotations

from datetime import date
from decimal import Decimal
from pathlib import Path
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from invoice_automation.api.app import app
from invoice_automation.api.deps import (
    get_approval_store,
    get_audit_log,
    get_extractor,
    get_qbo_client,
)
from invoice_automation.approvals import ApprovalRequest, ApprovalStore
from invoice_automation.audit import AuditEvent, AuditLog
from invoice_automation.models import Account, Attachable, Bill, BillLine, Vendor


# ---------------------------------------------------------------------------
# Helpers / factories
# ---------------------------------------------------------------------------

def _make_fake_qbo():
    qbo = MagicMock()
    qbo.find_or_create_vendor.return_value = Vendor.model_validate(
        {"Id": "63", "SyncToken": "0", "DisplayName": "Nguyen-Roach", "Active": True}
    )
    qbo.list_expense_accounts.return_value = [
        Account.model_validate(
            {"Id": "69", "SyncToken": "0", "Name": "Office Expense",
             "AccountType": "Expense", "Active": True}
        )
    ]
    qbo.create_bill.return_value = Bill.model_validate({
        "Id": "150",
        "SyncToken": "0",
        "VendorRef": {"value": "63"},
        "TxnDate": "2021-02-23",
        "TotalAmt": "232.95",
        "Balance": "232.95",
        "Line": [],
    })
    qbo.upload_attachment.return_value = Attachable.model_validate({
        "Id": "1567892",
        "FileName": "batch1-0001.pdf",
        "ContentType": "application/pdf",
    })
    qbo._tokens = MagicMock()
    qbo._tokens.realm_id = "12345"
    qbo._request.return_value = {"QueryResponse": {"Bill": []}}
    qbo.list_unpaid_bills.return_value = []
    return qbo


def _make_real_audit_log(tmp_path: Path) -> AuditLog:
    return AuditLog(tmp_path / "events.jsonl")


def _make_real_approval_store(tmp_path: Path) -> ApprovalStore:
    return ApprovalStore(
        approvers_path=tmp_path / "approvers.json",
        requests_path=tmp_path / "approvals.json",
    )


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture()
def client_full(tmp_path):
    """TestClient with QBO mocked but real audit_log + approval_store backed by tmp_path."""
    fake_qbo = _make_fake_qbo()
    audit = _make_real_audit_log(tmp_path)
    store = _make_real_approval_store(tmp_path)

    app.dependency_overrides[get_qbo_client] = lambda: fake_qbo
    app.dependency_overrides[get_audit_log] = lambda: audit
    app.dependency_overrides[get_approval_store] = lambda: store
    # Keep extractor mocked to avoid needing an API key
    from invoice_automation.models.extracted import ExtractedInvoice
    fake_ext = MagicMock()
    fake_ext.extract.return_value = ExtractedInvoice(
        vendor_name="Nguyen-Roach",
        invoice_number="84652373",
        invoice_date=date(2021, 2, 23),
        due_date=None,
        total_amount=Decimal("232.95"),
        currency="USD",
        description="Test invoice",
        confidence=0.95,
    )
    app.dependency_overrides[get_extractor] = lambda: fake_ext

    with TestClient(app) as c:
        yield c, fake_qbo, audit, store
    app.dependency_overrides.clear()


@pytest.fixture()
def client_audit_only(tmp_path):
    """TestClient with just audit_log backed by tmp_path."""
    audit = _make_real_audit_log(tmp_path)
    app.dependency_overrides[get_audit_log] = lambda: audit
    with TestClient(app) as c:
        yield c, audit
    app.dependency_overrides.clear()


@pytest.fixture()
def client_approvals(tmp_path):
    """TestClient with real approval_store + audit_log."""
    audit = _make_real_audit_log(tmp_path)
    store = _make_real_approval_store(tmp_path)
    app.dependency_overrides[get_audit_log] = lambda: audit
    app.dependency_overrides[get_approval_store] = lambda: store
    with TestClient(app) as c:
        yield c, store, audit
    app.dependency_overrides.clear()


@pytest.fixture()
def client_payments(tmp_path):
    """TestClient with real store + mocked QBO."""
    fake_qbo = _make_fake_qbo()
    audit = _make_real_audit_log(tmp_path)
    store = _make_real_approval_store(tmp_path)
    app.dependency_overrides[get_qbo_client] = lambda: fake_qbo
    app.dependency_overrides[get_audit_log] = lambda: audit
    app.dependency_overrides[get_approval_store] = lambda: store
    with TestClient(app) as c:
        yield c, fake_qbo, store, audit
    app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# /api/audit/{filename}
# ---------------------------------------------------------------------------

def test_audit_returns_empty_events(client_audit_only):
    client, _ = client_audit_only
    resp = client.get("/api/audit/nonexistent.jpg")
    assert resp.status_code == 200
    body = resp.json()
    assert body["invoice_filename"] == "nonexistent.jpg"
    assert body["events"] == []


def test_audit_returns_events(client_audit_only):
    client, audit = client_audit_only
    audit.append(invoice_filename="test.jpg", stage="received")
    audit.append(invoice_filename="test.jpg", stage="extracted", model="openai", confidence=0.9, elapsed_seconds=1.0)

    resp = client.get("/api/audit/test.jpg")
    assert resp.status_code == 200
    body = resp.json()
    assert body["invoice_filename"] == "test.jpg"
    assert len(body["events"]) == 2
    assert body["events"][0]["stage"] == "received"
    assert body["events"][1]["stage"] == "extracted"
    assert body["events"][1]["details"]["model"] == "openai"


def test_audit_filters_by_filename(client_audit_only):
    client, audit = client_audit_only
    audit.append(invoice_filename="a.jpg", stage="received")
    audit.append(invoice_filename="b.jpg", stage="received")

    resp = client.get("/api/audit/a.jpg")
    body = resp.json()
    assert len(body["events"]) == 1


# ---------------------------------------------------------------------------
# /api/archive
# ---------------------------------------------------------------------------

def test_archive_returns_dict(tmp_path):
    app.dependency_overrides.clear()
    # No archive dir means empty dict
    with TestClient(app) as client:
        resp = client.get("/api/archive")
    assert resp.status_code == 200
    assert isinstance(resp.json(), dict)


# ---------------------------------------------------------------------------
# /api/approvers
# ---------------------------------------------------------------------------

def test_list_approvers(client_approvals):
    client, store, _ = client_approvals
    resp = client.get("/api/approvers")
    assert resp.status_code == 200
    body = resp.json()
    assert "approvers" in body
    assert len(body["approvers"]) == 3
    names = [a["name"] for a in body["approvers"]]
    assert "Alice Chen" in names
    assert "Bob Patel" in names
    assert "Carol Singh" in names


# ---------------------------------------------------------------------------
# /api/approvals — list + filter
# ---------------------------------------------------------------------------

def test_approvals_empty(client_approvals):
    client, store, _ = client_approvals
    resp = client.get("/api/approvals")
    assert resp.status_code == 200
    assert resp.json()["requests"] == []


def test_approvals_list_after_create(client_approvals):
    client, store, _ = client_approvals
    store.create_request(
        invoice_filename="inv.jpg",
        bill_id="150",
        vendor_name="Acme",
        total_amount="100.00",
    )
    resp = client.get("/api/approvals")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["requests"]) == 1
    assert body["requests"][0]["status"] == "pending"


def test_approvals_status_filter(client_approvals):
    client, store, _ = client_approvals
    req = store.create_request(
        invoice_filename="inv.jpg", bill_id="150", vendor_name="Acme", total_amount="100.00"
    )
    store.decide(req.request_id, decision="approved")

    resp_pending = client.get("/api/approvals?status=pending")
    assert len(resp_pending.json()["requests"]) == 0

    resp_approved = client.get("/api/approvals?status=approved")
    assert len(resp_approved.json()["requests"]) == 1


# ---------------------------------------------------------------------------
# /api/approvals/{request_id} — get single
# ---------------------------------------------------------------------------

def test_get_approval_not_found(client_approvals):
    client, _, _ = client_approvals
    resp = client.get("/api/approvals/nonexistent")
    assert resp.status_code == 404


def test_get_approval_found(client_approvals):
    client, store, _ = client_approvals
    req = store.create_request(
        invoice_filename="inv.jpg", bill_id="150", vendor_name="Acme", total_amount="100.00"
    )
    resp = client.get(f"/api/approvals/{req.request_id}")
    assert resp.status_code == 200
    body = resp.json()
    assert body["request_id"] == req.request_id
    assert body["bill_id"] == "150"


# ---------------------------------------------------------------------------
# /api/approvals/{request_id}/decide
# ---------------------------------------------------------------------------

def test_decide_approval_approved(client_approvals):
    client, store, audit = client_approvals
    req = store.create_request(
        invoice_filename="inv.jpg", bill_id="150", vendor_name="Acme", total_amount="100.00"
    )
    resp = client.post(
        f"/api/approvals/{req.request_id}/decide",
        json={"decision": "approved"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "approved"
    assert body["decided_at"] is not None

    # Audit event logged
    events = audit.for_invoice("inv.jpg")
    assert any(e.stage == "approved" for e in events)


def test_decide_approval_rejected_with_note(client_approvals):
    client, store, audit = client_approvals
    req = store.create_request(
        invoice_filename="inv2.jpg", bill_id="151", vendor_name="BetaCo", total_amount="50.00"
    )
    resp = client.post(
        f"/api/approvals/{req.request_id}/decide",
        json={"decision": "rejected", "note": "Duplicate"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "rejected"
    assert body["decision_note"] == "Duplicate"


def test_decide_approval_not_found(client_approvals):
    client, _, _ = client_approvals
    resp = client.post(
        "/api/approvals/doesnotexist/decide",
        json={"decision": "approved"},
    )
    assert resp.status_code == 404


def test_decide_approval_invalid_decision(client_approvals):
    client, store, _ = client_approvals
    req = store.create_request(
        invoice_filename="inv3.jpg", bill_id="152", vendor_name="Corp", total_amount="75.00"
    )
    resp = client.post(
        f"/api/approvals/{req.request_id}/decide",
        json={"decision": "maybe"},
    )
    assert resp.status_code == 422


# ---------------------------------------------------------------------------
# /api/payments/schedule
# ---------------------------------------------------------------------------

def test_payment_schedule_empty(client_payments):
    client, fake_qbo, store, _ = client_payments
    resp = client.get("/api/payments/schedule")
    assert resp.status_code == 200
    body = resp.json()
    assert "next_run_date" in body
    assert "days_until_next_run" in body
    assert isinstance(body["days_until_next_run"], int)
    assert body["days_until_next_run"] >= 0
    assert body["bills"] == []
    assert body["total_amount"] == "0"


def test_payment_schedule_with_approved_bill(client_payments):
    client, fake_qbo, store, _ = client_payments
    # Create and approve a request
    req = store.create_request(
        invoice_filename="inv.jpg",
        bill_id="150",
        vendor_name="Scott-Howard",
        total_amount="153.92",
    )
    store.decide(req.request_id, decision="approved")

    # QBO returns the bill as unpaid
    fake_qbo.list_unpaid_bills.return_value = [
        Bill.model_validate({
            "Id": "150",
            "SyncToken": "0",
            "VendorRef": {"value": "61"},
            "TxnDate": "2020-06-11",
            "TotalAmt": "153.92",
            "Balance": "153.92",
            "Line": [],
        })
    ]

    resp = client.get("/api/payments/schedule")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["bills"]) == 1
    bill = body["bills"][0]
    assert bill["bill_id"] == "150"
    assert bill["vendor_name"] == "Scott-Howard"
    assert bill["total_amount"] == "153.92"
    assert body["total_amount"] == "153.92"


# ---------------------------------------------------------------------------
# /api/payments/bank-file.csv
# ---------------------------------------------------------------------------

def test_bank_csv_empty(client_payments):
    client, _, _, _ = client_payments
    resp = client.get("/api/payments/bank-file.csv")
    assert resp.status_code == 200
    assert "text/csv" in resp.headers["content-type"]
    assert "attachment" in resp.headers.get("content-disposition", "")
    # Header row only
    lines = resp.text.strip().splitlines()
    assert len(lines) == 1
    assert "ReferenceID" in lines[0]


def test_bank_csv_with_data(client_payments):
    client, fake_qbo, store, _ = client_payments
    req = store.create_request(
        invoice_filename="inv.jpg",
        bill_id="150",
        vendor_name="Scott-Howard",
        total_amount="153.92",
    )
    store.decide(req.request_id, decision="approved")
    fake_qbo.list_unpaid_bills.return_value = [
        Bill.model_validate({
            "Id": "150",
            "SyncToken": "0",
            "VendorRef": {"value": "61"},
            "TxnDate": "2020-06-11",
            "TotalAmt": "153.92",
            "Balance": "153.92",
            "Line": [],
        })
    ]
    resp = client.get("/api/payments/bank-file.csv")
    assert resp.status_code == 200
    lines = resp.text.strip().splitlines()
    assert len(lines) == 2
    assert "Scott-Howard" in lines[1]
    assert "153.92" in lines[1]


# ---------------------------------------------------------------------------
# /api/payments/submit
# ---------------------------------------------------------------------------

def test_payment_submit_empty(client_payments):
    client, _, _, _ = client_payments
    resp = client.post("/api/payments/submit")
    assert resp.status_code == 200
    body = resp.json()
    assert body["submitted"] is True
    assert body["bill_count"] == 0
    assert "batch_id" in body


def test_payment_submit_logs_events(client_payments):
    client, fake_qbo, store, audit = client_payments
    req = store.create_request(
        invoice_filename="inv.jpg",
        bill_id="150",
        vendor_name="Scott-Howard",
        total_amount="153.92",
    )
    store.decide(req.request_id, decision="approved")
    fake_qbo.list_unpaid_bills.return_value = [
        Bill.model_validate({
            "Id": "150",
            "SyncToken": "0",
            "VendorRef": {"value": "61"},
            "TxnDate": "2020-06-11",
            "TotalAmt": "153.92",
            "Balance": "153.92",
            "Line": [],
        })
    ]
    resp = client.post("/api/payments/submit")
    assert resp.status_code == 200
    body = resp.json()
    assert body["submitted"] is True
    assert body["bill_count"] == 1

    # Check audit events were logged
    all_events = audit.all_events()
    payment_events = [e for e in all_events if e.stage == "payment_scheduled"]
    assert len(payment_events) == 1
    assert payment_events[0].details["bill_id"] == "150"
