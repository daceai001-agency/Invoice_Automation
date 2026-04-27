# tests/conftest.py
import pytest

@pytest.fixture
def fixed_now(mocker):
    """Freeze datetime.now() for predictable token-expiry tests."""
    from datetime import datetime, timezone
    fixed = datetime(2026, 4, 27, 12, 0, 0, tzinfo=timezone.utc)
    mocker.patch("invoice_automation.tokens.datetime", wraps=__import__("datetime").datetime).now.return_value = fixed
    return fixed
