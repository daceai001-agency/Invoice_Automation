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
  // Filing + approval fields (may be null if filing/approval failed)
  archive_path: string | null;
  sha1: string | null;
  approval_request_id: string | null;
  approver_email: string | null;
  approver_name: string | null;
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

// ─── /api/audit ──────────────────────────────────────────────────────────────

export type AuditEvent = {
  stage: string;
  timestamp: string;
  details: Record<string, unknown>;
};

export type AuditTrail = {
  invoice_filename: string;
  events: AuditEvent[];
};

// ─── /api/archive ─────────────────────────────────────────────────────────────

export type ArchiveFile = {
  invoice_number: string;
  filename: string;
  size: number;
  sha1: string;
  path: string;
};

// Nested: year → month → vendor → files[]
export type ArchiveTree = Record<string, Record<string, Record<string, ArchiveFile[]>>>;

// ─── /api/approvals ───────────────────────────────────────────────────────────

export type Approver = {
  name: string;
  email: string;
  projects: string[];
};

export type ApprovalRequest = {
  request_id: string;
  invoice_filename: string;
  bill_id: string;
  vendor_name: string;
  total_amount: string;
  approver_email: string;
  approver_name: string;
  sent_at: string;
  status: "pending" | "approved" | "rejected";
  decided_at: string | null;
  decision_note: string | null;
};

// ─── /api/payments ────────────────────────────────────────────────────────────

export type PaymentBill = {
  bill_id: string;
  vendor_name: string;
  vendor_id: string | null;
  total_amount: string;
  currency: string;
  txn_date: string;
  due_date: string | null;
  approved_by: string;
  approved_at: string;
};

export type PaymentSchedule = {
  next_run_date: string;
  days_until_next_run: number;
  bills: PaymentBill[];
  total_amount: string;
};

export type PaymentSubmitResponse = {
  submitted: boolean;
  batch_id: string;
  bill_count: number;
  total_amount: string;
};
