from __future__ import annotations
import base64
import json
from typing import Any
from openai import OpenAI
from invoice_automation.openai_config import OpenAIConfig
from invoice_automation.models import ExtractedInvoice

SYSTEM_PROMPT = """You are an expert at extracting structured data from invoice images.

Given an image of an invoice, extract the following fields and return them as JSON:
- vendor_name: the company that issued the invoice (the seller, NOT the buyer)
- invoice_number: the invoice's unique identifier
- invoice_date: the date the invoice was issued, as YYYY-MM-DD
- due_date: payment due date as YYYY-MM-DD, or omit if not present
- total_amount: the final total to be paid, as a string like "123.45" (no currency symbol, period as decimal separator)
- currency: 3-letter ISO code (USD, EUR, GBP, etc.); default USD if not stated
- description: a short summary of what the invoice is for (e.g. "Office supplies", "Consulting services")
- confidence: your confidence in the extraction, 0.0 to 1.0

Be precise. If a field is missing or unclear, omit it (for optional fields) or use your best inference (for required fields)."""


class OpenAIExtractor:
    """Extracts structured invoice data from images using OpenAI's vision API."""

    def __init__(self, config: OpenAIConfig, client: OpenAI | None = None) -> None:
        self._config = config
        self._client = client or OpenAI(api_key=config.api_key.get_secret_value())

    def extract(self, image_bytes: bytes, *, image_format: str = "image/jpeg") -> ExtractedInvoice:
        """Extract structured fields from an invoice image.

        Args:
            image_bytes: raw bytes of a JPEG, PNG, or PDF page rendered as image
            image_format: MIME type, e.g. "image/jpeg" or "image/png"
        """
        b64 = base64.b64encode(image_bytes).decode("ascii")
        data_url = f"data:{image_format};base64,{b64}"

        response = self._client.chat.completions.create(
            model=self._config.extraction_model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": "Extract the invoice fields from this image."},
                        {"type": "image_url", "image_url": {"url": data_url}},
                    ],
                },
            ],
            response_format={
                "type": "json_schema",
                "json_schema": {
                    "name": "ExtractedInvoice",
                    "schema": _build_json_schema(),
                    "strict": True,
                },
            },
            temperature=0,
        )

        content = response.choices[0].message.content
        if content is None:
            raise ValueError("OpenAI returned empty content")
        parsed: dict[str, Any] = json.loads(content)
        return ExtractedInvoice.model_validate(parsed)


def _build_json_schema() -> dict:
    """JSON schema for OpenAI's structured-output mode.

    NB: OpenAI's strict json_schema mode requires:
    - additionalProperties: false on every object
    - all fields listed in 'required' (use null for optionals via type union)
    """
    return {
        "type": "object",
        "additionalProperties": False,
        "required": ["vendor_name", "invoice_number", "invoice_date", "due_date",
                     "total_amount", "currency", "description", "confidence"],
        "properties": {
            "vendor_name": {"type": "string"},
            "invoice_number": {"type": ["string", "null"]},
            "invoice_date": {"type": "string", "description": "YYYY-MM-DD"},
            "due_date": {"type": ["string", "null"], "description": "YYYY-MM-DD or null"},
            "total_amount": {"type": "string", "description": "decimal as string e.g. '123.45'"},
            "currency": {"type": "string", "description": "3-letter ISO"},
            "description": {"type": ["string", "null"]},
            "confidence": {"type": "number", "minimum": 0.0, "maximum": 1.0},
        },
    }
