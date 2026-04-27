"""Tests for the ApprovalStore class."""
from __future__ import annotations

from pathlib import Path

import pytest

from invoice_automation.approvals import (
    Approver,
    ApprovalRequest,
    ApprovalStore,
    DEFAULT_APPROVERS,
)


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture()
def store(tmp_path: Path) -> ApprovalStore:
    return ApprovalStore(
        approvers_path=tmp_path / "approvers.json",
        requests_path=tmp_path / "approvals.json",
    )


# ---------------------------------------------------------------------------
# Approver loading
# ---------------------------------------------------------------------------

def test_default_approvers_seeded(store: ApprovalStore, tmp_path: Path):
    """If approvers.json doesn't exist, DEFAULT_APPROVERS should be written."""
    approvers = store.list_approvers()
    assert len(approvers) == len(DEFAULT_APPROVERS)
    assert approvers[0].name == "Alice Chen"
    assert approvers[1].name == "Bob Patel"
    assert approvers[2].name == "Carol Singh"


def test_approver_emails(store: ApprovalStore):
    approvers = store.list_approvers()
    emails = {a.email for a in approvers}
    assert "alice.chen@yourclient.com" in emails
    assert "carol.singh@yourclient.com" in emails


def test_approver_projects(store: ApprovalStore):
    approvers = store.list_approvers()
    alice = next(a for a in approvers if a.name == "Alice Chen")
    assert "Phoenix" in alice.projects


def test_custom_approvers_file(tmp_path: Path):
    """If approvers.json already exists, it should be loaded as-is."""
    import json
    approvers_path = tmp_path / "approvers.json"
    approvers_path.write_text(
        json.dumps([{"name": "Dave", "email": "dave@example.com", "projects": ["X"]}])
    )
    store = ApprovalStore(
        approvers_path=approvers_path,
        requests_path=tmp_path / "approvals.json",
    )
    approvers = store.list_approvers()
    assert len(approvers) == 1
    assert approvers[0].name == "Dave"


# ---------------------------------------------------------------------------
# create_request routing
# ---------------------------------------------------------------------------

def test_create_request_returns_approval_request(store: ApprovalStore):
    req = store.create_request(
        invoice_filename="inv.jpg",
        bill_id="150",
        vendor_name="Acme",
        total_amount="100.00",
    )
    assert isinstance(req, ApprovalRequest)
    assert req.invoice_filename == "inv.jpg"
    assert req.bill_id == "150"
    assert req.vendor_name == "Acme"
    assert req.total_amount == "100.00"
    assert req.status == "pending"
    assert req.request_id  # non-empty
    assert req.approver_email
    assert req.approver_name


def test_create_request_routing_digit_bill_id(store: ApprovalStore):
    """bill_id='150' → 150 % 3 == 0 → Alice Chen."""
    req = store.create_request(
        invoice_filename="inv.jpg",
        bill_id="150",
        vendor_name="Acme",
        total_amount="50.00",
    )
    assert req.approver_email == "alice.chen@yourclient.com"


def test_create_request_routing_different_bill_ids(store: ApprovalStore):
    """Different bill_ids route to different (possibly) approvers."""
    reqs = [
        store.create_request(
            invoice_filename=f"inv-{i}.jpg",
            bill_id=str(i),
            vendor_name="Vendor",
            total_amount="10.00",
        )
        for i in range(9)
    ]
    # All 3 approvers should appear across 9 bills (0,3,6 → Alice; 1,4,7 → Bob; 2,5,8 → Carol)
    emails = {r.approver_email for r in reqs}
    assert len(emails) == 3


def test_create_request_persists(store: ApprovalStore):
    store.create_request(
        invoice_filename="a.jpg", bill_id="1", vendor_name="V", total_amount="1.00"
    )
    # Re-create store from same files
    store2 = ApprovalStore(
        approvers_path=store.approvers_path,
        requests_path=store.requests_path,
    )
    requests = store2.list_requests()
    assert len(requests) == 1
    assert requests[0].invoice_filename == "a.jpg"


# ---------------------------------------------------------------------------
# get_request
# ---------------------------------------------------------------------------

def test_get_request_found(store: ApprovalStore):
    req = store.create_request(
        invoice_filename="b.jpg", bill_id="2", vendor_name="V", total_amount="2.00"
    )
    fetched = store.get_request(req.request_id)
    assert fetched is not None
    assert fetched.request_id == req.request_id


def test_get_request_not_found(store: ApprovalStore):
    assert store.get_request("nonexistent") is None


# ---------------------------------------------------------------------------
# decide
# ---------------------------------------------------------------------------

def test_decide_approved(store: ApprovalStore):
    req = store.create_request(
        invoice_filename="c.jpg", bill_id="3", vendor_name="V", total_amount="3.00"
    )
    updated = store.decide(req.request_id, decision="approved")
    assert updated.status == "approved"
    assert updated.decided_at is not None
    assert updated.decision_note is None


def test_decide_rejected_with_note(store: ApprovalStore):
    req = store.create_request(
        invoice_filename="d.jpg", bill_id="4", vendor_name="V", total_amount="4.00"
    )
    updated = store.decide(req.request_id, decision="rejected", note="Duplicate invoice")
    assert updated.status == "rejected"
    assert updated.decision_note == "Duplicate invoice"


def test_decide_persists(store: ApprovalStore):
    req = store.create_request(
        invoice_filename="e.jpg", bill_id="5", vendor_name="V", total_amount="5.00"
    )
    store.decide(req.request_id, decision="approved")

    store2 = ApprovalStore(
        approvers_path=store.approvers_path,
        requests_path=store.requests_path,
    )
    fetched = store2.get_request(req.request_id)
    assert fetched is not None
    assert fetched.status == "approved"


def test_decide_unknown_raises_key_error(store: ApprovalStore):
    with pytest.raises(KeyError):
        store.decide("bad-request-id", decision="approved")


# ---------------------------------------------------------------------------
# list_requests with multiple
# ---------------------------------------------------------------------------

def test_list_requests_multiple(store: ApprovalStore):
    for i in range(5):
        store.create_request(
            invoice_filename=f"inv-{i}.jpg",
            bill_id=str(i),
            vendor_name="V",
            total_amount=str(i * 10),
        )
    requests = store.list_requests()
    assert len(requests) == 5
