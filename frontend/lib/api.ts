import type {
  InboxResponse,
  ExtractResponse,
  PostRequest,
  PostResponse,
  PostedBillsResponse,
  AccountListResponse,
  VendorListResponse,
  ExtractedFields,
  AuditTrail,
  ArchiveTree,
  ApprovalRequest,
  Approver,
  PaymentSchedule,
  PaymentSubmitResponse,
} from "./types";

const BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001/api";

// Helper: throw on non-2xx with a useful message
async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body?.detail ?? detail;
    } catch {
      // ignore JSON parse failure
    }
    throw new Error(`API ${res.status}: ${detail}`);
  }
  return res.json() as Promise<T>;
}

// ─── Inbox ────────────────────────────────────────────────────────────────────

export async function fetchInbox(limit = 50): Promise<InboxResponse> {
  const res = await fetch(`${BASE}/inbox?limit=${limit}`, {
    cache: "no-store",
  });
  return handleResponse<InboxResponse>(res);
}

// ─── File URL ────────────────────────────────────────────────────────────────

export function getInvoiceImageUrl(filename: string): string {
  return `${BASE}/file/${encodeURIComponent(filename)}`;
}

// ─── Extract ──────────────────────────────────────────────────────────────────

export async function extractInvoice(
  filename: string
): Promise<ExtractResponse> {
  const res = await fetch(
    `${BASE}/extract/${encodeURIComponent(filename)}`,
    { method: "POST" }
  );
  return handleResponse<ExtractResponse>(res);
}

// ─── Post to QBO ─────────────────────────────────────────────────────────────

export async function postInvoice(
  filename: string,
  extracted: ExtractedFields,
  accountId?: string
): Promise<PostResponse> {
  const body: PostRequest = {
    filename,
    extracted,
    account_id: accountId ?? null,
  };
  const res = await fetch(`${BASE}/post`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return handleResponse<PostResponse>(res);
}

// ─── QBO reads ────────────────────────────────────────────────────────────────

export async function fetchPostedBills(): Promise<PostedBillsResponse> {
  const res = await fetch(`${BASE}/qbo/posted-bills`, { cache: "no-store" });
  return handleResponse<PostedBillsResponse>(res);
}

export async function fetchExpenseAccounts(): Promise<AccountListResponse> {
  const res = await fetch(`${BASE}/qbo/accounts`, { cache: "no-store" });
  return handleResponse<AccountListResponse>(res);
}

export async function fetchVendors(): Promise<VendorListResponse> {
  const res = await fetch(`${BASE}/qbo/vendors`, { cache: "no-store" });
  return handleResponse<VendorListResponse>(res);
}

// ─── Audit trail ──────────────────────────────────────────────────────────────

export async function fetchAuditTrail(filename: string): Promise<AuditTrail> {
  const res = await fetch(`${BASE}/audit/${encodeURIComponent(filename)}`, {
    cache: "no-store",
  });
  return handleResponse<AuditTrail>(res);
}

// ─── Archive ─────────────────────────────────────────────────────────────────

export async function fetchArchive(): Promise<{ tree: ArchiveTree }> {
  const res = await fetch(`${BASE}/archive`, { cache: "no-store" });
  return handleResponse<{ tree: ArchiveTree }>(res);
}

export function archiveFileUrl(path: string): string {
  return `${BASE}/archive/file/${path}`;
}

// ─── Approvals ────────────────────────────────────────────────────────────────

export async function fetchApprovals(
  status?: "pending" | "approved" | "rejected"
): Promise<{ requests: ApprovalRequest[] }> {
  const url = status ? `${BASE}/approvals?status=${status}` : `${BASE}/approvals`;
  const res = await fetch(url, { cache: "no-store" });
  return handleResponse<{ requests: ApprovalRequest[] }>(res);
}

export async function fetchApproval(token: string): Promise<ApprovalRequest> {
  const res = await fetch(`${BASE}/approvals/${encodeURIComponent(token)}`, {
    cache: "no-store",
  });
  return handleResponse<ApprovalRequest>(res);
}

export async function decideApproval(
  token: string,
  decision: "approved" | "rejected",
  note?: string
): Promise<ApprovalRequest> {
  const res = await fetch(
    `${BASE}/approvals/${encodeURIComponent(token)}/decide`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, note: note ?? null }),
    }
  );
  return handleResponse<ApprovalRequest>(res);
}

export async function fetchApprovers(): Promise<{ approvers: Approver[] }> {
  const res = await fetch(`${BASE}/approvers`, { cache: "no-store" });
  return handleResponse<{ approvers: Approver[] }>(res);
}

// ─── Payments ────────────────────────────────────────────────────────────────

export async function fetchPaymentSchedule(): Promise<PaymentSchedule> {
  const res = await fetch(`${BASE}/payments/schedule`, { cache: "no-store" });
  return handleResponse<PaymentSchedule>(res);
}

export function bankFileUrl(): string {
  return `${BASE}/payments/bank-file.csv`;
}

export async function submitPayments(): Promise<PaymentSubmitResponse> {
  const res = await fetch(`${BASE}/payments/submit`, { method: "POST" });
  return handleResponse<PaymentSubmitResponse>(res);
}

// ─── Cinema run ───────────────────────────────────────────────────────────────

export interface SampledInvoice {
  filename: string;
  vendor_hint: string;
  total_hint: string;
}

export interface SampleInvoicesResponse {
  invoices: SampledInvoice[];
  available: boolean;
}

export async function fetchSampleInvoices(n = 3): Promise<SampleInvoicesResponse> {
  const res = await fetch(`${BASE}/run/sample-invoices?n=${n}`, {
    cache: "no-store",
  });
  return handleResponse<SampleInvoicesResponse>(res);
}
