# src/invoice_automation/qbo_client.py
from __future__ import annotations
import json
import urllib.parse
import requests
from invoice_automation.config import QBOConfig, TOKEN_URL
from invoice_automation.tokens import TokenStorage, TokenBundle
from invoice_automation.exceptions import (
    QBOError, QBOAuthError, QBONotFoundError, QBOValidationError,
    QBORateLimitError, QBOServerError,
)
from invoice_automation.models import CompanyInfo, Vendor, Account, Bill, Attachable
from datetime import date
from decimal import Decimal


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

    def _refresh_access_token(self) -> None:
        assert self._tokens is not None
        resp = self._session.post(
            TOKEN_URL,
            data={"grant_type": "refresh_token", "refresh_token": self._tokens.refresh_token},
            auth=(self._config.client_id, self._config.client_secret.get_secret_value()),
            headers={"Accept": "application/json"},
            timeout=30,
        )
        if resp.status_code != 200:
            body = None
            try:
                body = resp.json()
            except ValueError:
                body = resp.text
            raise QBOAuthError(
                "Refresh token exchange failed — re-run scripts/authorize.py",
                status_code=resp.status_code, response_body=body,
            )
        new_bundle = TokenBundle.from_token_response(resp.json(), realm_id=self._tokens.realm_id)
        self._token_storage.save(new_bundle)
        self._tokens = new_bundle

    def _request(self, method: str, path: str, *, _retry: bool = False, **kwargs) -> dict:
        assert self._tokens is not None
        url = f"{self._config.api_base}/v3/company/{self._tokens.realm_id}/{path}"
        params = kwargs.pop("params", {}) or {}
        params.setdefault("minorversion", self._config.minor_version)
        headers = kwargs.pop("headers", {}) or {}
        headers.setdefault("Authorization", f"Bearer {self._tokens.access_token}")
        headers.setdefault("Accept", "application/json")

        resp = self._session.request(method, url, params=params, headers=headers, **kwargs)

        if resp.status_code == 401:
            if _retry:
                raise QBOAuthError(
                    "Still 401 after token refresh — re-run scripts/authorize.py",
                    status_code=401,
                )
            self._refresh_access_token()
            # Recurse with retry flag, dropping the stale Authorization header so the
            # new one (built from the freshly-saved self._tokens) is used.
            fresh_headers = {k: v for k, v in headers.items() if k != "Authorization"}
            return self._request(method, path, _retry=True, params=params, headers=fresh_headers, **kwargs)

        if resp.status_code in (200, 201):
            return resp.json()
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

    # ------------------------------------------------------------------
    # Task 10: read methods
    # ------------------------------------------------------------------

    def get_company_info(self) -> CompanyInfo:
        body = self._request("GET", f"companyinfo/{self._tokens.realm_id}")
        return CompanyInfo.model_validate(body["CompanyInfo"])

    def get_vendor(self, vendor_id: str) -> Vendor:
        body = self._request("GET", f"vendor/{vendor_id}")
        return Vendor.model_validate(body["Vendor"])

    def _query(self, qql: str) -> dict:
        """Send a QBO query using %20-encoded spaces (QBO spec requirement)."""
        encoded = urllib.parse.quote(qql, safe="")
        return self._request("GET", f"query?query={encoded}")

    def find_vendor(self, display_name: str, *, active_only: bool = True) -> Vendor | None:
        escaped = display_name.replace("'", "''")
        where = f"DisplayName = '{escaped}'"
        if active_only:
            where += " and Active = true"
        qql = f"select * from Vendor where {where} maxresults 1"
        body = self._query(qql)
        rows = body.get("QueryResponse", {}).get("Vendor", [])
        return Vendor.model_validate(rows[0]) if rows else None

    # ------------------------------------------------------------------
    # Task 11: create_vendor + find_or_create_vendor
    # ------------------------------------------------------------------

    def create_vendor(self, display_name: str, primary_email: str | None = None) -> Vendor:
        payload = Vendor(display_name=display_name, primary_email=primary_email).to_create_payload()
        body = self._request("POST", "vendor", json=payload)
        return Vendor.model_validate(body["Vendor"])

    def find_or_create_vendor(self, display_name: str, primary_email: str | None = None) -> Vendor:
        existing = self.find_vendor(display_name)
        return existing if existing is not None else self.create_vendor(display_name, primary_email=primary_email)

    # ------------------------------------------------------------------
    # Task 12: list_expense_accounts, create_bill, get_bill, list_unpaid_bills
    # ------------------------------------------------------------------

    def list_expense_accounts(self) -> list[Account]:
        qql = "select * from Account where AccountType = 'Expense' and Active = true"
        body = self._query(qql)
        rows = body.get("QueryResponse", {}).get("Account", [])
        return [Account.model_validate(r) for r in rows]

    def create_bill(
        self,
        *,
        vendor_id: str,
        account_id: str,
        total_amount: Decimal,
        txn_date: date,
        line_description: str,
        currency_ref: str = "USD",
        private_note: str | None = None,
    ) -> Bill:
        payload = Bill.to_create_payload(
            vendor_id=vendor_id, account_id=account_id, total_amount=total_amount,
            txn_date=txn_date, line_description=line_description, currency_ref=currency_ref,
            private_note=private_note,
        )
        body = self._request("POST", "bill", json=payload)
        return Bill.model_validate(body["Bill"])

    def get_bill(self, bill_id: str) -> Bill:
        body = self._request("GET", f"bill/{bill_id}")
        return Bill.model_validate(body["Bill"])

    def list_unpaid_bills(self) -> list[Bill]:
        qql = "select * from Bill where Balance > '0'"
        body = self._query(qql)
        rows = body.get("QueryResponse", {}).get("Bill", [])
        return [Bill.model_validate(r) for r in rows]

    # ------------------------------------------------------------------
    # Task 13: upload_attachment
    # ------------------------------------------------------------------

    def upload_attachment(
        self,
        file_bytes: bytes,
        filename: str,
        content_type: str = "application/pdf",
        attach_to: tuple[str, str] | None = None,
    ) -> Attachable:
        metadata: dict = {"FileName": filename, "ContentType": content_type}
        if attach_to is not None:
            entity_type, entity_id = attach_to
            metadata["AttachableRef"] = [{"EntityRef": {"type": entity_type, "value": entity_id}}]

        files = [
            ("file_metadata_01", ("metadata.json", json.dumps(metadata), "application/json")),
            ("file_content_01", (filename, file_bytes, content_type)),
        ]
        body = self._request("POST", "upload", files=files)
        wrapped = body.get("AttachableResponse", [])
        if not wrapped:
            raise QBOError("Empty AttachableResponse from /upload", response_body=body)
        return Attachable.model_validate(wrapped[0]["Attachable"])
