"""Approval flow endpoints."""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from invoice_automation.api.deps import get_approval_store, get_audit_log
from invoice_automation.api.schemas import (
    ApprovalRequestOut,
    ApprovalsListResponse,
    ApproverOut,
    ApproversResponse,
    DecideBody,
)

router = APIRouter(prefix="/api")


def _request_to_out(r) -> ApprovalRequestOut:
    return ApprovalRequestOut(
        request_id=r.request_id,
        invoice_filename=r.invoice_filename,
        bill_id=r.bill_id,
        vendor_name=r.vendor_name,
        total_amount=r.total_amount,
        approver_email=r.approver_email,
        approver_name=r.approver_name,
        sent_at=r.sent_at,
        status=r.status,
        decided_at=r.decided_at,
        decision_note=r.decision_note,
    )


@router.get("/approvers", response_model=ApproversResponse)
def list_approvers(store=Depends(get_approval_store)):
    """Return the list of configured approvers."""
    approvers = store.list_approvers()
    return ApproversResponse(
        approvers=[
            ApproverOut(name=a.name, email=a.email, projects=a.projects)
            for a in approvers
        ]
    )


@router.get("/approvals", response_model=ApprovalsListResponse)
def list_approvals(
    status: Optional[str] = Query(default=None),
    store=Depends(get_approval_store),
):
    """Return all approval requests, optionally filtered by status."""
    requests = store.list_requests()
    if status:
        requests = [r for r in requests if r.status == status]
    return ApprovalsListResponse(requests=[_request_to_out(r) for r in requests])


@router.get("/approvals/{request_id}", response_model=ApprovalRequestOut)
def get_approval(request_id: str, store=Depends(get_approval_store)):
    """Return a single approval request by ID."""
    req = store.get_request(request_id)
    if req is None:
        raise HTTPException(status_code=404, detail=f"Approval request {request_id!r} not found")
    return _request_to_out(req)


@router.post("/approvals/{request_id}/decide", response_model=ApprovalRequestOut)
def decide_approval(
    request_id: str,
    body: DecideBody,
    store=Depends(get_approval_store),
    audit_log=Depends(get_audit_log),
):
    """Record an approval or rejection decision."""
    try:
        req = store.decide(request_id, decision=body.decision, note=body.note)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    # Log the event to the audit log
    audit_log.append(
        invoice_filename=req.invoice_filename,
        stage=body.decision,   # "approved" or "rejected"
        request_id=request_id,
        approver_email=req.approver_email,
        note=body.note,
    )

    return _request_to_out(req)
