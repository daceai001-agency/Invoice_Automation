from __future__ import annotations
import json
import threading
import uuid
from dataclasses import dataclass, asdict, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal


@dataclass
class Approver:
    name: str
    email: str
    projects: list[str] = field(default_factory=list)


@dataclass
class ApprovalRequest:
    request_id: str             # short uuid hex
    invoice_filename: str
    bill_id: str                # QBO bill id
    vendor_name: str
    total_amount: str           # decimal as string
    approver_email: str
    approver_name: str
    sent_at: str                # ISO timestamp
    status: Literal["pending", "approved", "rejected"] = "pending"
    decided_at: str | None = None
    decision_note: str | None = None


DEFAULT_APPROVERS: list[Approver] = [
    Approver(
        name="Alice Chen",
        email="alice.chen@yourclient.com",
        projects=["Phoenix", "Atlas"],
    ),
    Approver(
        name="Bob Patel",
        email="bob.patel@yourclient.com",
        projects=["Hermes"],
    ),
    Approver(
        name="Carol Singh",
        email="carol.singh@yourclient.com",
        projects=["Apollo", "default"],
    ),
]


class ApprovalStore:
    """Persists approvers + approval requests to JSON files."""

    def __init__(self, approvers_path: Path, requests_path: Path) -> None:
        self.approvers_path = approvers_path
        self.requests_path = requests_path
        self._lock = threading.Lock()
        # Seed approvers file if missing
        if not self.approvers_path.exists():
            self.approvers_path.parent.mkdir(parents=True, exist_ok=True)
            self.approvers_path.write_text(
                json.dumps([asdict(a) for a in DEFAULT_APPROVERS], indent=2)
            )

    def list_approvers(self) -> list[Approver]:
        return [Approver(**d) for d in json.loads(self.approvers_path.read_text())]

    def list_requests(self) -> list[ApprovalRequest]:
        if not self.requests_path.exists():
            return []
        return [ApprovalRequest(**d) for d in json.loads(self.requests_path.read_text())]

    def get_request(self, request_id: str) -> ApprovalRequest | None:
        for r in self.list_requests():
            if r.request_id == request_id:
                return r
        return None

    def create_request(
        self,
        *,
        invoice_filename: str,
        bill_id: str,
        vendor_name: str,
        total_amount: str,
    ) -> ApprovalRequest:
        """Create and persist a new approval request, routing by bill_id."""
        approvers = self.list_approvers()
        if bill_id.isdigit():
            idx = int(bill_id) % len(approvers)
        else:
            idx = hash(bill_id) % len(approvers)
        chosen = approvers[idx]

        req = ApprovalRequest(
            request_id=uuid.uuid4().hex[:12],
            invoice_filename=invoice_filename,
            bill_id=bill_id,
            vendor_name=vendor_name,
            total_amount=total_amount,
            approver_email=chosen.email,
            approver_name=chosen.name,
            sent_at=datetime.now(timezone.utc).isoformat(),
        )
        with self._lock:
            current = self.list_requests()
            current.append(req)
            self.requests_path.write_text(
                json.dumps([asdict(r) for r in current], indent=2)
            )
        return req

    def decide(
        self,
        request_id: str,
        *,
        decision: Literal["approved", "rejected"],
        note: str | None = None,
    ) -> ApprovalRequest:
        """Record an approval or rejection decision."""
        with self._lock:
            requests = self.list_requests()
            for r in requests:
                if r.request_id == request_id:
                    r.status = decision
                    r.decided_at = datetime.now(timezone.utc).isoformat()
                    r.decision_note = note
                    self.requests_path.write_text(
                        json.dumps([asdict(rr) for rr in requests], indent=2)
                    )
                    return r
        raise KeyError(f"Approval request {request_id} not found")
