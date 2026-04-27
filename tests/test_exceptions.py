# tests/test_exceptions.py
from invoice_automation.exceptions import (
    QBOError, QBOAuthError, QBONotFoundError, QBOValidationError,
    QBORateLimitError, QBOServerError,
)

def test_hierarchy():
    for sub in (QBOAuthError, QBONotFoundError, QBOValidationError, QBORateLimitError, QBOServerError):
        assert issubclass(sub, QBOError)

def test_carries_status_and_body():
    e = QBOError("boom", status_code=400, response_body={"x": 1})
    assert str(e) == "boom"
    assert e.status_code == 400
    assert e.response_body == {"x": 1}

def test_rate_limit_carries_retry_after():
    e = QBORateLimitError("slow down", status_code=429, response_body=None, retry_after=12)
    assert e.retry_after == 12
