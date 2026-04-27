"""GET /api/qbo/* — QBO read endpoints (vendors, accounts, posted bills)."""
from __future__ import annotations

from fastapi import APIRouter, Depends

from invoice_automation.api.deps import get_qbo_client
from invoice_automation.api.schemas import (
    AccountListResponse,
    PostedBill,
    PostedBillsResponse,
    QBOItem,
    VendorListResponse,
)

router = APIRouter(prefix="/api/qbo")


@router.get("/vendors", response_model=VendorListResponse)
def list_vendors(qbo=Depends(get_qbo_client)):
    """List all active vendors in QBO."""
    body = qbo._query("select * from Vendor where Active = true maxresults 100")
    rows = body.get("QueryResponse", {}).get("Vendor", [])
    vendors = [
        QBOItem(id=r["Id"], display_name=r.get("DisplayName", ""))
        for r in rows
    ]
    return VendorListResponse(vendors=vendors)


@router.get("/accounts", response_model=AccountListResponse)
def list_accounts(qbo=Depends(get_qbo_client)):
    """List all active expense accounts in QBO."""
    accounts = qbo.list_expense_accounts()
    items = [QBOItem(id=a.id, display_name=a.name) for a in accounts]
    return AccountListResponse(accounts=items)


@router.get("/posted-bills", response_model=PostedBillsResponse)
def list_posted_bills(qbo=Depends(get_qbo_client)):
    """Return bills posted by this pipeline (identified by PrivateNote prefix)."""
    body = qbo._request(
        "GET",
        "query",
        params={"query": "select * from Bill where PrivateNote like 'kaggle-pipeline:%'"},
    )
    rows = body.get("QueryResponse", {}).get("Bill", [])
    bills = []
    for r in rows:
        vendor_ref = r.get("VendorRef") or {}
        bills.append(
            PostedBill(
                bill_id=r["Id"],
                vendor_id=vendor_ref.get("value"),
                total_amount=str(r.get("TotalAmt", "0")),
                txn_date=r.get("TxnDate", ""),
                private_note=r.get("PrivateNote"),
            )
        )
    return PostedBillsResponse(bills=bills)
