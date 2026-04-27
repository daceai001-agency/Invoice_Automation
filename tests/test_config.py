import pytest
from pydantic import ValidationError
from invoice_automation.config import QBOConfig

def test_loads_sandbox_config_from_env(monkeypatch):
    monkeypatch.setenv("QBO_SANDBOX_CLIENT_ID", "abc")
    monkeypatch.setenv("QBO_SANDBOX_CLIENT_SECRET", "secret")
    monkeypatch.setenv("QBO_SANDBOX_REALM_ID", "12345")
    monkeypatch.setenv("QBO_ENVIRONMENT", "sandbox")
    cfg = QBOConfig(_env_file=None)
    assert cfg.client_id == "abc"
    assert cfg.client_secret.get_secret_value() == "secret"
    assert cfg.realm_id == "12345"
    assert cfg.api_base == "https://sandbox-quickbooks.api.intuit.com"
    assert cfg.minor_version == 75

def test_production_api_base(monkeypatch):
    monkeypatch.setenv("QBO_SANDBOX_CLIENT_ID", "abc")
    monkeypatch.setenv("QBO_SANDBOX_CLIENT_SECRET", "secret")
    monkeypatch.setenv("QBO_SANDBOX_REALM_ID", "12345")
    monkeypatch.setenv("QBO_ENVIRONMENT", "production")
    cfg = QBOConfig(_env_file=None)
    assert cfg.api_base == "https://quickbooks.api.intuit.com"

def test_missing_required_raises(monkeypatch):
    for var in ("QBO_SANDBOX_CLIENT_ID", "QBO_SANDBOX_CLIENT_SECRET", "QBO_SANDBOX_REALM_ID"):
        monkeypatch.delenv(var, raising=False)
    with pytest.raises(ValidationError):
        QBOConfig(_env_file=None)
