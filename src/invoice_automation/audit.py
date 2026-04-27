from __future__ import annotations
from dataclasses import dataclass, asdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal
import json
import threading

EventStage = Literal[
    "received",
    "extracted",
    "filed",
    "posted",
    "approval_sent",
    "approved",
    "rejected",
    "payment_scheduled",
]


@dataclass
class AuditEvent:
    invoice_filename: str
    stage: EventStage
    timestamp: str          # ISO 8601 UTC
    details: dict           # stage-specific payload


class AuditLog:
    """Append-only JSONL audit log. Thread-safe writes; readers don't lock."""

    def __init__(self, path: Path) -> None:
        self.path = path
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()

    def append(
        self,
        *,
        invoice_filename: str,
        stage: EventStage,
        **details,
    ) -> AuditEvent:
        event = AuditEvent(
            invoice_filename=invoice_filename,
            stage=stage,
            timestamp=datetime.now(timezone.utc).isoformat(),
            details=details,
        )
        with self._lock:
            with self.path.open("a", encoding="utf-8") as f:
                f.write(json.dumps(asdict(event)) + "\n")
        return event

    def for_invoice(self, invoice_filename: str) -> list[AuditEvent]:
        """Return all events for one invoice in chronological order."""
        if not self.path.exists():
            return []
        out: list[AuditEvent] = []
        with self.path.open(encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                d = json.loads(line)
                if d.get("invoice_filename") == invoice_filename:
                    out.append(AuditEvent(**d))
        return out

    def all_events(self) -> list[AuditEvent]:
        if not self.path.exists():
            return []
        out: list[AuditEvent] = []
        with self.path.open(encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                out.append(AuditEvent(**json.loads(line)))
        return out
