# src/invoice_automation/tokens.py
from __future__ import annotations
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Protocol
import os

from pydantic import BaseModel


class TokenBundle(BaseModel):
    access_token: str
    refresh_token: str
    realm_id: str
    access_expires_at: datetime
    refresh_expires_at: datetime

    def is_access_expired(self, *, skew_seconds: int = 30) -> bool:
        return datetime.now(timezone.utc) >= (self.access_expires_at - timedelta(seconds=skew_seconds))

    @classmethod
    def from_token_response(cls, payload: dict, *, realm_id: str) -> "TokenBundle":
        now = datetime.now(timezone.utc)
        return cls(
            access_token=payload["access_token"],
            refresh_token=payload["refresh_token"],
            realm_id=realm_id,
            access_expires_at=now + timedelta(seconds=int(payload["expires_in"])),
            refresh_expires_at=now + timedelta(seconds=int(payload.get("x_refresh_token_expires_in", 8726400))),
        )


class TokenStorage(Protocol):
    def load(self) -> TokenBundle | None: ...
    def save(self, bundle: TokenBundle) -> None: ...


class FileTokenStorage:
    def __init__(self, path: Path) -> None:
        self.path = path

    def load(self) -> TokenBundle | None:
        if not self.path.exists():
            return None
        return TokenBundle.model_validate_json(self.path.read_text())

    def save(self, bundle: TokenBundle) -> None:
        self.path.write_text(bundle.model_dump_json(indent=2))
        os.chmod(self.path, 0o600)
