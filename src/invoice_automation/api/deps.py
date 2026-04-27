"""FastAPI dependency singletons.

Kept in a separate module so routes can import from here without creating
a circular dependency with app.py (which imports the routes).
"""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path


@lru_cache(maxsize=1)
def get_qbo_client():
    """Return a single QBOClient instance (constructed once per process)."""
    from invoice_automation.config import QBOConfig
    from invoice_automation.tokens import FileTokenStorage
    from invoice_automation.qbo_client import QBOClient

    project_root = Path(__file__).resolve().parents[3]
    token_path = project_root / ".qbo_tokens.json"
    return QBOClient(QBOConfig(), FileTokenStorage(token_path))


@lru_cache(maxsize=1)
def get_extractor():
    """Return a single OpenAIExtractor instance (constructed once per process)."""
    from invoice_automation.openai_config import OpenAIConfig
    from invoice_automation.extraction import OpenAIExtractor

    return OpenAIExtractor(OpenAIConfig())
