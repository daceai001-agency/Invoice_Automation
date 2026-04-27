# The Ledger — Invoice Automation Frontend

"Editorial Ledger" aesthetic. Next.js 15, Fraunces + Source Serif 4, rubber-stamp status indicators.

## Run

### 1. Start the backend

From the repo root:

```bash
PYTHONPATH=src uv run uvicorn invoice_automation.api.app:app --port 8001
```

### 2. Start the frontend

From `frontend/`:

```bash
npm run dev
```

### 3. Open the app

```
http://localhost:3000
```

---

## Stack

- **Next.js 16** (App Router, TypeScript)
- **Tailwind CSS v4** (CSS-first, no tailwind.config.ts)
- **Fonts:** Fraunces (display/stamps) + Source Serif 4 (body) via `next/font/google`
- **Animation:** Motion (Framer Motion successor) for staggered card reveals and stamp transitions
- **Icons:** Lucide React (sparingly)
- **Backend:** FastAPI at `http://localhost:8001`

## Pages

| Route | Description |
|---|---|
| `/` | Dashboard — inbox stats, invoice grid, nav |
| `/invoice/[filename]` | Invoice review: extraction, posting, audit trail |
| `/archive` | Filing cabinet — nested year/month/vendor tree of archived PDFs |
| `/payments` | Payment run — countdown, approved bills table, bank file download, submit |
| `/approvals/sent` | Approval outbox — mock email previews grouped by status |
| `/approve/[token]` | Approver click-through — review invoice, approve or reject with stamp animation |

## Structure

```
app/
  layout.tsx                  # root layout: Fraunces + Source Serif 4 loaded here
  globals.css                 # design tokens, paper texture, stamp/button styles
  page.tsx                    # Dashboard — inbox stats + invoice grid + nav links
  invoice/[filename]/
    page.tsx                  # route entry (async params)
    InvoiceReview.tsx         # client component: extraction + posting workflow
  archive/
    page.tsx                  # server component: filing cabinet tree
    ArchiveClient.tsx         # client: VendorCard with hover states
  payments/
    page.tsx                  # server component: countdown + bills table
    PaymentsClient.tsx        # client: submit + bank file download actions
  approvals/sent/
    page.tsx                  # server component: email preview outbox
  approve/[token]/
    page.tsx                  # server component: fetch approval request
    ApproveClient.tsx         # client: decision buttons + stamp animation

components/
  Header.tsx                  # masthead with "The Ledger" title
  NavLinks.tsx                # client nav: The Ledger · Archive · Approvals · Payments
  RubberStamp.tsx             # the distinctive stamp (rotated, oxblood, double-border)
  AuditTimeline.tsx           # client: collapsible audit trail with oxblood timeline
  InvoiceCard.tsx             # one row in the inbox grid with stagger animation
  StatBlock.tsx               # number + label stat display
  FieldRow.tsx                # editable label-value row with inline pencil edit
  HairlineRule.tsx            # 1px rule
  DoubleRule.tsx              # 1px / 4px gap / 1px rule

lib/
  api.ts                      # fetch wrappers for the FastAPI backend
  types.ts                    # TypeScript types matching backend schemas
```

## Design tokens

| Token | Value | Usage |
|---|---|---|
| `--paper` | `#F8F4ED` | Main background |
| `--paper-deep` | `#EFE8DA` | Cards, hover states |
| `--ink` | `#1A1612` | Primary text |
| `--ink-muted` | `#4A4138` | Secondary text |
| `--ink-faint` | `#8A7F71` | Labels, captions |
| `--oxblood` | `#7A2A2A` | Stamps, CTAs, key numbers |
| `--oxblood-faint` | `#A05050` | Hover for oxblood elements |
| `--rule` | `#D4CCB8` | Hairline rules |
