// Types mirroring the FastAPI backend schemas (src/invoice_automation/api/schemas.py)

// ─── /api/inbox ──────────────────────────────────────────────────────────────

export interface GroundTruth {
  vendor_name: string;
  invoice_number: string;
  invoice_date: string; // ISO date string
  total_amount: string; // decimal as string
}

export interface InvoiceListItem {
  filename: string;
  ground_truth: GroundTruth;
}

export interface InboxResponse {
  invoices: InvoiceListItem[];
  total: number;
}

// ─── /api/extract ────────────────────────────────────────────────────────────

export interface ExtractedFields {
  vendor_name: string;
  invoice_number: string | null;
  invoice_date: string; // ISO date
  due_date: string | null;
  total_amount: string;
  currency: string;
  description: string | null;
  confidence: number;
}

export interface ExtractResponse {
  filename: string;
  extracted: ExtractedFields;
  elapsed_seconds: number;
}

// ─── /api/post ───────────────────────────────────────────────────────────────

export interface PostRequest {
  filename: string;
  extracted: ExtractedFields;
  account_id?: string | null;
}

export interface PostResponse {
  bill_id: string;
  vendor_id: string;
  attachment_id: string;
  sandbox_url: string;
}

// ─── /api/qbo/* ──────────────────────────────────────────────────────────────

export interface QBOItem {
  id: string;
  display_name: string;
}

export interface VendorListResponse {
  vendors: QBOItem[];
}

export interface AccountListResponse {
  accounts: QBOItem[];
}

export interface PostedBill {
  bill_id: string;
  vendor_id: string | null;
  total_amount: string;
  txn_date: string;
  private_note: string | null;
}

export interface PostedBillsResponse {
  bills: PostedBill[];
}

// ─── UI state helpers ─────────────────────────────────────────────────────────

export type InvoiceStatus =
  | "RECEIVED"
  | "PROCESSING"
  | "EXTRACTED"
  | "POSTED"
  | "REVIEW";
