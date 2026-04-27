import pytest
from pydantic import ValidationError
from invoice_automation.openai_config import OpenAIConfig

def test_loads_from_env(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    monkeypatch.setenv("OPENAI_EXTRACTION_MODEL", "gpt-4o-mini")
    cfg = OpenAIConfig(_env_file=None)
    assert cfg.api_key.get_secret_value() == "sk-test"
    assert cfg.extraction_model == "gpt-4o-mini"

def test_default_model(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    monkeypatch.delenv("OPENAI_EXTRACTION_MODEL", raising=False)
    cfg = OpenAIConfig(_env_file=None)
    assert cfg.extraction_model == "gpt-4o-mini"

def test_missing_api_key_raises(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    with pytest.raises(ValidationError):
        OpenAIConfig(_env_file=None)
