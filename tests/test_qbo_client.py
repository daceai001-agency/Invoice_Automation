# tests/test_qbo_client.py
from datetime import datetime, timezone, timedelta
from pathlib import Path
import json
import pytest
import responses
from pydantic import SecretStr
from invoice_automation.config import QBOConfig
from invoice_automation.tokens import TokenBundle, FileTokenStorage
from invoice_automation.qbo_client import QBOClient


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
