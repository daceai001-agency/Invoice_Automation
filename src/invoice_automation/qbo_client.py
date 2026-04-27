# src/invoice_automation/qbo_client.py
from __future__ import annotations
import requests
from invoice_automation.config import QBOConfig
from invoice_automation.tokens import TokenStorage, TokenBundle
from invoice_automation.exceptions import (
    QBOError, QBOAuthError, QBONotFoundError, QBOValidationError,
    QBORateLimitError, QBOServerError,
)


class QBOClient:
    def __init__(
        self,
        config: QBOConfig,
        token_storage: TokenStorage,
        session: requests.Session | None = None,
    ) -> None:
        self._config = config
        self._token_storage = token_storage
        self._tokens: TokenBundle | None = token_storage.load()
        if self._tokens is None:
            raise QBOAuthError("No tokens stored — run scripts/authorize.py first")
        self._session = session or requests.Session()

    def _request(self, method: str, path: str, *, _retry: bool = False, **kwargs) -> dict:
        assert self._tokens is not None
        url = f"{self._config.api_base}/v3/company/{self._tokens.realm_id}/{path}"
        params = kwargs.pop("params", {}) or {}
        params.setdefault("minorversion", self._config.minor_version)
        headers = kwargs.pop("headers", {}) or {}
        headers.setdefault("Authorization", f"Bearer {self._tokens.access_token}")
        headers.setdefault("Accept", "application/json")

        resp = self._session.request(method, url, params=params, headers=headers, **kwargs)

        if resp.status_code in (200, 201):
            return resp.json()
        # 401 handling deferred to Task 9 — for now treat as generic error
        body = None
        try:
            body = resp.json()
        except ValueError:
            body = resp.text
        if resp.status_code == 404:
            raise QBONotFoundError(f"Not found: {path}", status_code=404, response_body=body)
        if resp.status_code == 400:
            raise QBOValidationError(f"Bad request: {path}", status_code=400, response_body=body)
        if resp.status_code == 429:
            raise QBORateLimitError(
                "Rate limited", status_code=429, response_body=body,
                retry_after=int(resp.headers.get("Retry-After", "0")) or None,
            )
        if 500 <= resp.status_code < 600:
            raise QBOServerError(f"Server error: {resp.status_code}", status_code=resp.status_code, response_body=body)
        raise QBOError(f"Unexpected status {resp.status_code}", status_code=resp.status_code, response_body=body)
