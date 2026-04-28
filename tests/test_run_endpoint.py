"""Tests for GET /api/run/sample-invoices."""
from __future__ import annotations

from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from invoice_automation.api.app import app


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


# ---------------------------------------------------------------------------
# /api/run/sample-invoices — dataset unavailable (mocked path)
# ---------------------------------------------------------------------------

def test_sample_invoices_unavailable(client):
    """When SAMPLES_ROOT doesn't exist the endpoint returns available=False."""
    import invoice_automation.api.routes.run as run_module

    original = run_module.SAMPLES_ROOT
    try:
        run_module.SAMPLES_ROOT = Path("/nonexistent/path/that/does/not/exist")
        resp = client.get("/api/run/sample-invoices?n=3")
        assert resp.status_code == 200
        body = resp.json()
        assert body["available"] is False
        assert body["invoices"] == []
    finally:
        run_module.SAMPLES_ROOT = original


def test_sample_invoices_n_param_validation(client):
    """Query param n must be 1–10; outside range returns 422."""
    resp_low = client.get("/api/run/sample-invoices?n=0")
    assert resp_low.status_code == 422

    resp_high = client.get("/api/run/sample-invoices?n=11")
    assert resp_high.status_code == 422


def test_sample_invoices_default_n(client):
    """Default n=3; when dataset is unavailable we still get a valid shape."""
    import invoice_automation.api.routes.run as run_module

    original = run_module.SAMPLES_ROOT
    try:
        run_module.SAMPLES_ROOT = Path("/nonexistent")
        resp = client.get("/api/run/sample-invoices")  # no ?n
        assert resp.status_code == 200
        body = resp.json()
        assert "invoices" in body
        assert "available" in body
    finally:
        run_module.SAMPLES_ROOT = original
