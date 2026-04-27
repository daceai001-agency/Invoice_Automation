import type {
  InboxResponse,
  ExtractResponse,
  PostRequest,
  PostResponse,
  PostedBillsResponse,
  AccountListResponse,
  VendorListResponse,
  ExtractedFields,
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
