"""Tests for the AuditLog class."""
from __future__ import annotations

import json
import threading
from pathlib import Path

import pytest

from invoice_automation.audit import AuditLog, AuditEvent


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture()
def log_path(tmp_path: Path) -> Path:
    return tmp_path / "events.jsonl"


@pytest.fixture()
def audit_log(log_path: Path) -> AuditLog:
    return AuditLog(log_path)


# ---------------------------------------------------------------------------
# Basic append + read-back
# ---------------------------------------------------------------------------

def test_append_creates_file(audit_log: AuditLog, log_path: Path):
    audit_log.append(invoice_filename="inv-001.jpg", stage="received")
    assert log_path.exists()


def test_append_returns_event(audit_log: AuditLog):
    event = audit_log.append(invoice_filename="inv-001.jpg", stage="received")
    assert isinstance(event, AuditEvent)
    assert event.invoice_filename == "inv-001.jpg"
    assert event.stage == "received"
    assert event.timestamp  # non-empty ISO string
    assert event.details == {}


def test_append_with_details(audit_log: AuditLog):
    event = audit_log.append(
        invoice_filename="inv-001.jpg",
        stage="extracted",
        model="openai",
        confidence=0.95,
        elapsed_seconds=1.23,
    )
    assert event.details == {"model": "openai", "confidence": 0.95, "elapsed_seconds": 1.23}


def test_file_is_valid_jsonl(audit_log: AuditLog, log_path: Path):
    audit_log.append(invoice_filename="a.jpg", stage="received")
    audit_log.append(invoice_filename="b.jpg", stage="extracted", model="openai", confidence=0.9, elapsed_seconds=1.0)
    lines = [l for l in log_path.read_text().splitlines() if l.strip()]
    assert len(lines) == 2
    for line in lines:
        d = json.loads(line)
        assert "invoice_filename" in d
        assert "stage" in d
        assert "timestamp" in d
        assert "details" in d


# ---------------------------------------------------------------------------
# for_invoice filtering
# ---------------------------------------------------------------------------

def test_for_invoice_returns_correct_events(audit_log: AuditLog):
    audit_log.append(invoice_filename="alpha.jpg", stage="received")
    audit_log.append(invoice_filename="beta.jpg", stage="received")
    audit_log.append(invoice_filename="alpha.jpg", stage="extracted", model="openai", confidence=0.9, elapsed_seconds=0.5)

    alpha_events = audit_log.for_invoice("alpha.jpg")
    assert len(alpha_events) == 2
    assert alpha_events[0].stage == "received"
    assert alpha_events[1].stage == "extracted"


def test_for_invoice_empty_when_no_match(audit_log: AuditLog):
    audit_log.append(invoice_filename="alpha.jpg", stage="received")
    assert audit_log.for_invoice("gamma.jpg") == []


def test_for_invoice_missing_file(tmp_path: Path):
    log = AuditLog(tmp_path / "events.jsonl")
    assert log.for_invoice("anything.jpg") == []


# ---------------------------------------------------------------------------
# all_events
# ---------------------------------------------------------------------------

def test_all_events(audit_log: AuditLog):
    audit_log.append(invoice_filename="a.jpg", stage="received")
    audit_log.append(invoice_filename="b.jpg", stage="received")
    events = audit_log.all_events()
    assert len(events) == 2


def test_all_events_empty_file(tmp_path: Path):
    log = AuditLog(tmp_path / "events.jsonl")
    assert log.all_events() == []


# ---------------------------------------------------------------------------
# Thread safety smoke test
# ---------------------------------------------------------------------------

def test_concurrent_appends_no_corruption(tmp_path: Path):
    """Multiple threads appending simultaneously should not corrupt the file."""
    log = AuditLog(tmp_path / "events.jsonl")
    n_threads = 20
    n_writes = 10
    errors: list[Exception] = []

    def worker(thread_id: int):
        try:
            for i in range(n_writes):
                log.append(
                    invoice_filename=f"inv-{thread_id}.jpg",
                    stage="received",
                    write_index=i,
                )
        except Exception as exc:
            errors.append(exc)

    threads = [threading.Thread(target=worker, args=(i,)) for i in range(n_threads)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    assert not errors, f"Errors in threads: {errors}"

    events = log.all_events()
    assert len(events) == n_threads * n_writes

    # Every line should be valid JSON
    lines = [l for l in (tmp_path / "events.jsonl").read_text().splitlines() if l.strip()]
    for line in lines:
        json.loads(line)  # should not raise


# ---------------------------------------------------------------------------
# Parent directory auto-creation
# ---------------------------------------------------------------------------

def test_parent_dir_created(tmp_path: Path):
    deep_path = tmp_path / "a" / "b" / "c" / "events.jsonl"
    log = AuditLog(deep_path)
    log.append(invoice_filename="x.jpg", stage="received")
    assert deep_path.exists()
