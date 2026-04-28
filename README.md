# Invoice Automation

> An end-to-end finance pipeline that ingests vendor invoices, extracts structured data with AI vision, posts them to QuickBooks Online, routes them for human approval, and prepares a bank payment file — all visible through a polished web UI.
>
> **Built by [DACE](mailto:hello@dace.agency) — Design · Automate · Create · Elevate**

---

## What it does

Replaces a 6-stage manual finance workflow:

```
┌────────────┐   ┌────────────┐   ┌────────────┐   ┌────────────┐   ┌────────────┐   ┌────────────┐
│ 1. Receive │ → │ 2. Extract │ → │  3. File   │ → │ 4. Post to │ → │ 5. Approval│ → │ 6. Payment │
│  invoice   │   │  fields    │   │ in archive │   │ QuickBooks │   │  routing   │   │  schedule  │
└────────────┘   └────────────┘   └────────────┘   └────────────┘   └────────────┘   └────────────┘
   local PDF      OpenAI vision    structured       real QBO API     mock approver    bi-monthly
   dataset       (gpt-4o-mini)    folder tree      (sandbox now)    + audit trail    bank CSV
```

**Median time per invoice end-to-end: ~12 seconds** (vs. ~8 minutes manual entry).

---

## Demo

### 🎬 Pipeline Cinema

Open `http://localhost:3000/run`, click **▶ BEGIN AUTOMATION**, watch three randomly-selected invoices traverse all six stages live with sportscaster narration, animated stage transitions, and a human-in-the-loop pause at the payment approval step.

### Other pages

| URL | What it shows |
|---|---|
| `/` | Dashboard — invoice inbox + stats + nav |
| `/run` | Pipeline Cinema (the demo) |
| `/invoice/[filename]` | Single invoice review with audit timeline |
| `/archive` | Filing-cabinet browser of archived PDFs |
| `/payments` | Payment schedule + bank-file CSV download |
| `/approvals/sent` | Approval outbox (mock email previews) |
| `/approve/[token]` | Approver-side click-through |

---

## What's real vs simulated

| Stage | Real today | Simulated for demo |
|---|---|---|
| 1 — Receive | ✅ Loads from local Kaggle dataset | (Gmail Pub/Sub watcher — out of scope) |
| 2 — Extract | ✅ Real OpenAI `gpt-4o-mini` vision calls | — |
| 3 — File | ✅ Real local files in `archive/{Year}/{Month}/{Vendor}/` | (Google Drive upload — swap the writer) |
| 4 — QBO post | ✅ Real `Bill` + `Vendor` + `Attachable` in QuickBooks Online sandbox | — |
| 5 — Approval | ✅ Real audit trail + decision UI | (SMTP send — Approve/Reject links work in-app) |
| 6 — Payment | ✅ Real CSV bank file generated | (SFTP to bank — `Submit` is a logged no-op) |

The simulated pieces are all **swap-the-writer** changes — pipeline logic, data shapes, UI flows, and audit trails are production-shaped.

---

## Architecture

```
┌─────────────────────────────┐         ┌──────────────────────────────┐
│       Next.js Frontend      │ ←───→   │       FastAPI Backend        │
│   (Editorial Ledger UI)     │  REST   │     (src/invoice_automation) │
│         port 3000           │         │           port 8001           │
└─────────────────────────────┘         └──────────────┬───────────────┘
                                                       │
              ┌────────────────────┬───────────────────┼────────────────────┐
              ▼                    ▼                   ▼                    ▼
     ┌──────────────┐    ┌──────────────┐    ┌────────────────┐   ┌──────────────┐
     │  OpenAI API  │    │  QBO REST    │    │  data/ (JSONL) │   │   archive/   │
     │ vision +     │    │  (sandbox)   │    │  events.jsonl  │   │  {Y}/{M}/    │
     │ structured   │    │  vendors,    │    │  approvals.json│   │  {vendor}/   │
     │ output       │    │  bills,      │    │  approvers.json│   │  {invoice}.pdf│
     │              │    │  attachments │    │                │   │              │
     └──────────────┘    └──────────────┘    └────────────────┘   └──────────────┘
```

**Tech:** Python 3.12, FastAPI, Pydantic v2, OpenAI SDK, requests · Next.js 16, TypeScript, Tailwind CSS v4, Motion · QBO OAuth 2.0, Kaggle dataset (8K labeled invoices)

---

## Quickstart

### Prerequisites

- Python 3.12+ (`brew install python@3.12` on macOS)
- [`uv`](https://github.com/astral-sh/uv) (`brew install uv` or `curl -LsSf https://astral.sh/uv/install.sh | sh`)
- Node.js 20+
- Intuit Developer account → app → sandbox credentials (Client ID, Client Secret, Realm ID)
- OpenAI API key

### 1. Clone

```bash
git clone git@github.com:daceai001-agency/Invoice_Automation.git
cd Invoice_Automation
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env and fill in:
#   QBO_SANDBOX_CLIENT_ID, QBO_SANDBOX_CLIENT_SECRET, QBO_SANDBOX_REALM_ID
#   OPENAI_API_KEY
chmod 600 .env
```

### 3. Install backend dependencies

```bash
uv sync --all-extras
```

### 4. Authorize against QBO Sandbox (one-time OAuth)

```bash
uv run python scripts/authorize.py
```

A browser opens → click **Connect** → tokens saved to `.qbo_tokens.json` (gitignored, mode 600).

### 5. (Optional) Download the sample invoice dataset

```bash
# Requires Kaggle API token at ~/.kaggle/kaggle.json
mkdir -p samples/invoices
kaggle datasets download \
  -d osamahosamabdellatif/high-quality-invoice-images-for-ocr \
  -p samples/invoices --unzip
```

8,181 labeled invoice JPGs, ~1.14 GB. Documented in `samples/README.md`.

### 6. Install frontend dependencies

```bash
cd frontend && npm install && cd ..
```

### 7. Start both servers

```bash
# Terminal 1 — backend
PYTHONPATH=src uv run uvicorn invoice_automation.api.app:app --port 8001

# Terminal 2 — frontend
cd frontend && npm run dev
```

Open **http://localhost:3000** in your browser.

---

## Repo layout

```
Invoice_Automation/
├── src/invoice_automation/
│   ├── config.py                 # QBO config (pydantic-settings)
│   ├── openai_config.py          # OpenAI config
│   ├── tokens.py                 # TokenBundle + FileTokenStorage
│   ├── exceptions.py             # QBOError hierarchy
│   ├── qbo_client.py             # QBOClient — OAuth refresh, vendors, bills, attachments
│   ├── extraction.py             # OpenAIExtractor — vision + JSON-schema mode
│   ├── dataset.py                # Kaggle CSV loader + JPG→PDF
│   ├── audit.py                  # Append-only JSONL audit log
│   ├── filing.py                 # Drive-mirror local archive
│   ├── approvals.py              # Mock approver routing + decisions
│   ├── models/                   # Pydantic v2 models per QBO entity
│   └── api/                      # FastAPI app + routers
├── frontend/
│   ├── app/                      # Next.js App Router pages
│   ├── components/               # RubberStamp, PipelineLane, DaceWordmark, etc.
│   └── lib/                      # api client, types, runOrchestrator, audio
├── scripts/
│   ├── authorize.py              # One-time QBO OAuth flow
│   ├── demo_kaggle_to_qbo.py     # Post one Kaggle invoice end-to-end (uses labels)
│   ├── run_one_invoice.py        # Full pipeline on one invoice (uses OpenAI extraction)
│   └── benchmark_extraction.py   # Benchmark accuracy on N invoices
├── tests/                        # 124 unit tests + 1 sandbox integration test
├── samples/                      # Kaggle dataset (gitignored, see samples/README.md)
└── .env.example                  # Required env vars
```

---

## Testing

```bash
# Unit tests (fast, mocked HTTP)
uv run pytest -v
# → 124 passed in ~1.5s

# Integration test against the real QBO sandbox (slow, makes API calls)
uv run pytest -m integration -v -s

# Frontend type-check + build
cd frontend && npm run build
```

---

## Configuration reference

All credentials live in `.env` (gitignored, mode 600). See `.env.example`.

| Var | Purpose |
|---|---|
| `QBO_SANDBOX_CLIENT_ID` | Intuit dev app, **Development** environment |
| `QBO_SANDBOX_CLIENT_SECRET` | same |
| `QBO_SANDBOX_REALM_ID` | 16-digit sandbox company ID |
| `QBO_REDIRECT_URI` | OAuth callback (default `http://localhost:8000/callback`) |
| `QBO_ENVIRONMENT` | `sandbox` or `production` |
| `OPENAI_API_KEY` | OpenAI key with vision access |
| `OPENAI_EXTRACTION_MODEL` | default `gpt-4o-mini` |

---

## Extraction accuracy

Benchmarked on 20 random Kaggle invoices (out of 8,181):

| Field | True accuracy* | Notes |
|---|---|---|
| `vendor_name` | 100% | exact match |
| `invoice_number` | 100% | exact match |
| `invoice_date` | ~100% | apparent 80% — but the 20% "misses" are DD/MM ↔ MM/DD ambiguity in the Kaggle labels themselves |
| `total_amount` | ~100% | apparent 80% — but the 20% "misses" are Kaggle ground-truth labelling bugs (CSV says `0` while invoice clearly shows the real amount) |

*Cost: ~$0.0004/invoice with GPT-4o-mini. Throughput: 3.2s/invoice.*

Run the benchmark yourself:
```bash
uv run python scripts/benchmark_extraction.py 20
```

---

## Viewing your data in QuickBooks

The bills posted by this system are real QuickBooks Online records (in your sandbox). To see them:

1. Sign in to https://app.sandbox.qbo.intuit.com (or via [developer.intuit.com → Sandboxes → Launch](https://developer.intuit.com/app/developer/sandbox))
2. Left sidebar → **Expenses** → **Bills**
3. Each bill shows the vendor, amount, line item, and the original invoice PDF as an attachment

---

## Production readiness

This is an MVP for client demos. To take it to production:

- [ ] Apply for Intuit app review → unlocks Production QBO credentials
- [ ] Swap mock approval flow → real SES/SendGrid email with HMAC-signed links
- [ ] Swap local `archive/` → Google Drive API + service-account auth
- [ ] Swap mock bank `submit` → real SFTP + production bank file format (NACHA/ISO 20022)
- [ ] Add Gmail Pub/Sub watcher for stage 1 (out of scope for this MVP)
- [ ] Add SOC 2 controls + access audit
- [ ] Scale: extraction worker pool, idempotency keys, dead-letter queue

Estimated 2–4 weeks of focused work depending on the integrations needed.

---

## Credits

Built by **[DACE](mailto:hello@dace.agency)** — finance automation that thinks in your accountant's voice.

**D · A · C · E**
*Design · Automate · Create · Elevate*

For commercial inquiries: **hello@dace.agency**

---

## License

Code: proprietary, all rights reserved.
Sample dataset: [DbCL v1.0](https://opendatacommons.org/licenses/dbcl/1-0/) — see `samples/README.md`.
