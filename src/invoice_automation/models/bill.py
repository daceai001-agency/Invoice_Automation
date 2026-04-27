from datetime import date
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field, model_validator

class BillLine(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")
    amount: Decimal = Field(alias="Amount")
    description: str | None = Field(default=None, alias="Description")
    account_id: str | None = None  # populated by validator from AccountBasedExpenseLineDetail

    @model_validator(mode="before")
    @classmethod
    def _unwrap_account(cls, data):
        if isinstance(data, dict):
            detail = data.get("AccountBasedExpenseLineDetail")
            if isinstance(detail, dict):
                ref = detail.get("AccountRef") or {}
                data = {**data, "account_id": ref.get("value")}
        return data

class Bill(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")
    id: str = Field(alias="Id")
    sync_token: str = Field(alias="SyncToken")
    vendor_id: str | None = None
    txn_date: date = Field(alias="TxnDate")
    total_amount: Decimal = Field(alias="TotalAmt")
    balance: Decimal = Field(alias="Balance")
    lines: list[BillLine] = Field(default_factory=list, alias="Line")

    @model_validator(mode="before")
    @classmethod
    def _unwrap_vendor_ref(cls, data):
        if isinstance(data, dict) and "VendorRef" in data:
            ref = data["VendorRef"] or {}
            data = {**data, "vendor_id": ref.get("value")}
        return data

    @staticmethod
    def to_create_payload(
        *, vendor_id: str, account_id: str, total_amount: Decimal,
        txn_date: date, line_description: str, currency_ref: str = "USD",
        private_note: str | None = None,
    ) -> dict:
        amount_str = str(total_amount.quantize(Decimal("0.01")))
        payload: dict = {
            "VendorRef": {"value": vendor_id},
            "TxnDate": txn_date.isoformat(),
            "CurrencyRef": {"value": currency_ref},
            "Line": [{
                "Amount": amount_str,
                "DetailType": "AccountBasedExpenseLineDetail",
                "Description": line_description,
                "AccountBasedExpenseLineDetail": {"AccountRef": {"value": account_id}},
            }],
        }
        if private_note:
            payload["PrivateNote"] = private_note
        return payload
