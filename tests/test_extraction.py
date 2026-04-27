import json
from datetime import date
from decimal import Decimal
from unittest.mock import MagicMock
import pytest
from pydantic import SecretStr
from invoice_automation.openai_config import OpenAIConfig
from invoice_automation.models import ExtractedInvoice
from invoice_automation.extraction import OpenAIExtractor

@pytest.fixture
def config(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    return OpenAIConfig(_env_file=None)

@pytest.fixture
def mock_openai_client():
    client = MagicMock()
    return client

def test_extract_returns_parsed_invoice(config, mock_openai_client):
    # Mock the OpenAI response
    mock_response = MagicMock()
    mock_response.choices = [MagicMock()]
    mock_response.choices[0].message.content = json.dumps({
        "vendor_name": "Acme Supplies",
        "invoice_number": "INV-2026-0142",
        "invoice_date": "2026-04-25",
        "due_date": "2026-05-25",
        "total_amount": "1247.50",
        "currency": "USD",
        "description": "Office supplies",
        "confidence": 0.95,
    })
    mock_openai_client.chat.completions.create.return_value = mock_response

    extractor = OpenAIExtractor(config, client=mock_openai_client)
    result = extractor.extract(b"\xff\xd8\xff\xe0fakejpg", image_format="image/jpeg")
    assert isinstance(result, ExtractedInvoice)
    assert result.vendor_name == "Acme Supplies"
    assert result.invoice_date == date(2026, 4, 25)
    assert result.total_amount == Decimal("1247.50")

def test_extract_sends_correct_request_shape(config, mock_openai_client):
    mock_response = MagicMock()
    mock_response.choices = [MagicMock()]
    mock_response.choices[0].message.content = json.dumps({
        "vendor_name": "X", "invoice_date": "2026-01-01",
        "total_amount": "1.00",
    })
    mock_openai_client.chat.completions.create.return_value = mock_response

    extractor = OpenAIExtractor(config, client=mock_openai_client)
    extractor.extract(b"fakejpg", image_format="image/jpeg")

    # Inspect the call
    call_kwargs = mock_openai_client.chat.completions.create.call_args.kwargs
    assert call_kwargs["model"] == "gpt-4o-mini"
    assert call_kwargs["response_format"]["type"] == "json_schema"
    # Two messages: system + user
    msgs = call_kwargs["messages"]
    assert len(msgs) == 2
    assert msgs[0]["role"] == "system"
    assert msgs[1]["role"] == "user"
    # User message contains image as data URL
    user_content = msgs[1]["content"]
    assert any(p.get("type") == "image_url" for p in user_content)
    img_part = next(p for p in user_content if p.get("type") == "image_url")
    assert img_part["image_url"]["url"].startswith("data:image/jpeg;base64,")

def test_extract_handles_missing_optional_fields(config, mock_openai_client):
    mock_response = MagicMock()
    mock_response.choices = [MagicMock()]
    mock_response.choices[0].message.content = json.dumps({
        "vendor_name": "Bare", "invoice_date": "2026-04-01", "total_amount": "10.00",
    })
    mock_openai_client.chat.completions.create.return_value = mock_response

    extractor = OpenAIExtractor(config, client=mock_openai_client)
    result = extractor.extract(b"x", image_format="image/jpeg")
    assert result.invoice_number is None
    assert result.due_date is None
    assert result.currency == "USD"
    assert result.confidence == 1.0
