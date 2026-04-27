from datetime import date
from decimal import Decimal
from pydantic import BaseModel, ConfigDict


class ExtractedInvoice(BaseModel):
    """Structured fields extracted from an invoice image by an LLM."""
    model_config = ConfigDict(extra="ignore")

    vendor_name: str
    invoice_number: str | None = None
    invoice_date: date
    due_date: date | None = None
    total_amount: Decimal
    currency: str = "USD"
    description: str | None = None
    confidence: float = 1.0  # 0.0–1.0, model-reported or computed
