# tests/test_tokens.py
from datetime import datetime, timezone, timedelta
from pathlib import Path
import os
import pytest
from invoice_automation.tokens import TokenBundle, FileTokenStorage

def test_token_bundle_round_trip():
    now = datetime.now(timezone.utc)
    b = TokenBundle(
        access_token="a", refresh_token="r", realm_id="123",
        access_expires_at=now + timedelta(hours=1),
        refresh_expires_at=now + timedelta(days=100),
    )
    blob = b.model_dump_json()
    restored = TokenBundle.model_validate_json(blob)
    assert restored == b

def test_is_access_expired():
    now = datetime.now(timezone.utc)
    fresh = TokenBundle(
        access_token="a", refresh_token="r", realm_id="1",
        access_expires_at=now + timedelta(hours=1),
        refresh_expires_at=now + timedelta(days=100),
    )
    expired = TokenBundle(
        access_token="a", refresh_token="r", realm_id="1",
        access_expires_at=now - timedelta(seconds=1),
        refresh_expires_at=now + timedelta(days=100),
    )
    assert fresh.is_access_expired() is False
    assert expired.is_access_expired() is True

def test_file_storage_save_load(tmp_path: Path):
    p = tmp_path / "t.json"
    storage = FileTokenStorage(p)
    assert storage.load() is None
    now = datetime.now(timezone.utc)
    bundle = TokenBundle(
        access_token="a", refresh_token="r", realm_id="123",
        access_expires_at=now + timedelta(hours=1),
        refresh_expires_at=now + timedelta(days=100),
    )
    storage.save(bundle)
    assert storage.load() == bundle
    assert (os.stat(p).st_mode & 0o777) == 0o600

def test_from_token_response():
    payload = {
        "access_token": "AT", "refresh_token": "RT",
        "expires_in": 3600, "x_refresh_token_expires_in": 8726400,
    }
    before = datetime.now(timezone.utc)
    b = TokenBundle.from_token_response(payload, realm_id="999")
    after = datetime.now(timezone.utc)
    assert b.access_token == "AT"
    assert b.refresh_token == "RT"
    assert b.realm_id == "999"
    # Allow a few seconds slack for test execution time
    assert before + timedelta(seconds=3590) <= b.access_expires_at <= after + timedelta(seconds=3601)
