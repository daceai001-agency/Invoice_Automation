"""GET /api/audit/{filename} — return audit events for one invoice."""
from __future__ import annotations

from fastapi import APIRouter, Depends

from invoice_automation.api.deps import get_audit_log
from invoice_automation.api.schemas import AuditEventOut, AuditResponse

router = APIRouter(prefix="/api")


@router.get("/audit/{filename}", response_model=AuditResponse)
def get_audit(filename: str, audit_log=Depends(get_audit_log)):
    """Return all audit events for the given invoice filename."""
    events = audit_log.for_invoice(filename)
    return AuditResponse(
        invoice_filename=filename,
        events=[
            AuditEventOut(
                stage=e.stage,
                timestamp=e.timestamp,
                details=e.details,
            )
            for e in events
        ],
    )
