# Sample Invoice Dataset

## Source

- **Name:** High-Quality Invoice Images for OCR
- **Author:** Osama Hosam Abdellatif
- **URL:** https://www.kaggle.com/datasets/osamahosamabdellatif/high-quality-invoice-images-for-ocr
- **License:** Database Contents License (DbCL) v1.0
- **Size:** ~1.14 GB compressed, 2.2 GB unzipped

## Contents

- **8,181 JPG images** — A4-sized invoices at 300 DPI (2481×3508)
- **3 CSV label files** under `invoices/batch_1/batch_1/` — one row per image with:
  - `File Name` — JPG filename
  - `Json Data` — ground-truth structured fields (see schema below)
  - `OCRed Text` — pre-extracted text for comparison

Layout:
```
samples/invoices/
├── batch_1/batch_1/
│   ├── batch1_1.csv
│   ├── batch1_2.csv
│   ├── batch1_3.csv
│   └── batch1_{1,2,3}/  ← image subfolders
├── batch_2/batch_2/batch2_{1,2,3}/
└── batch_3/batch_{1,2,3}/batch{1,2,3}_{1..5}/
```

## Ground-truth JSON schema

```json
{
  "invoice": {
    "client_name": "...",
    "client_address": "...",
    "seller_name": "...",
    "seller_address": "...",
    "invoice_number": "...",
    "invoice_date": "MM/DD/YYYY",
    "due_date": "..."
  },
  "items": [
    {"description": "...", "quantity": "1.00", "total_price": "46.55"}
  ],
  "subtotal": {"tax": "21.18", "discount": "", "total": "232.95"},
  "payment_instructions": {
    "due_date": "", "bank_name": "", "account_number": "", "payment_method": ""
  }
}
```

## How to re-fetch

The `samples/invoices/` directory is gitignored (too large for git). To re-download:

```bash
# 1. Install Kaggle CLI (one-time, isolated env)
uv tool install --python 3.12 kaggle

# 2. Authenticate (use your own token from https://www.kaggle.com/settings/account)
export KAGGLE_API_TOKEN=KGAT_...

# 3. Download + unzip
mkdir -p samples/invoices
kaggle datasets download \
  -d osamahosamabdellatif/high-quality-invoice-images-for-ocr \
  -p samples/invoices --unzip
```

## How we use it

- **Extraction prompt design** — pick 3–5 representative images as fixtures for the Claude PDF extraction prompt
- **Accuracy benchmarking** — run extraction on all 8,181 → compare predicted JSON to ground-truth JSON → measure field-level accuracy
- **Edge-case mining** — sort by extraction-confidence, manually review the bottom 5%

## Caveats

- All invoices follow a similar **European-style template** (Net price / VAT% / Gross worth columns, IBAN, EU tax IDs). Real client invoices will have more layout variety — this dataset is for a strong baseline, not the full ground truth.
- All data is **synthetic** (faker-generated names, addresses, IBANs). No real PII.
- Single-page invoices only — multi-page handling needs separate test data.
