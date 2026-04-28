/**
 * Client-side async-generator state machine for the Pipeline Cinema.
 * Each invoice flows through 6 stages, yielding events the UI can render.
 */
import {
  extractInvoice,
  postInvoice,
  decideApproval,
  type SampledInvoice,
} from "./api";
import type { ExtractedFields } from "./types";

export type { SampledInvoice };

export type ExtractedData = ExtractedFields;

export type StageEvent =
  | { stage: "received"; invoice: SampledInvoice }
  | {
      stage: "extracted";
      invoice: SampledInvoice;
      extracted: ExtractedFields;
    }
  | {
      stage: "filed";
      invoice: SampledInvoice;
      path: string;
      sha1: string;
    }
  | {
      stage: "posted";
      invoice: SampledInvoice;
      bill_id: string;
      amount: string;
      vendor: string;
      sandbox_url: string;
      approval_request_id: string | null;
    }
  | {
      stage: "awaiting_human";
      invoice: SampledInvoice;
      bill_id: string;
      amount: string;
      vendor: string;
      approval_request_id: string | null;
    }
  | { stage: "decided"; invoice: SampledInvoice; decision: "pay" | "hold" }
  | { stage: "scheduled"; invoice: SampledInvoice; batch_id: string }
  | { stage: "held"; invoice: SampledInvoice };

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function makeBatchId(): string {
  const d = new Date();
  const dateStr = d.toISOString().split("T")[0];
  const seq = String(Math.floor(Math.random() * 999) + 1).padStart(3, "0");
  return `IA-${dateStr}-${seq}`;
}

export async function* runInvoice(
  invoice: SampledInvoice,
  awaitDecision: (
    bill_id: string,
    amount: string,
    vendor: string
  ) => Promise<"pay" | "hold">
): AsyncGenerator<StageEvent> {
  // Stage 01 — RECEIVED
  yield { stage: "received", invoice };
  await sleep(1800);

  // Stage 02 — EXTRACTED (real API call)
  let extracted: ExtractedFields;
  try {
    const resp = await extractInvoice(invoice.filename);
    extracted = resp.extracted;
  } catch {
    // Fallback — use ground-truth hints from the sample
    extracted = {
      vendor_name: invoice.vendor_hint || "Unknown Vendor",
      invoice_number: null,
      invoice_date: new Date().toISOString().split("T")[0],
      due_date: null,
      total_amount: invoice.total_hint || "0.00",
      currency: "USD",
      description: null,
      confidence: 0.85,
    };
  }
  yield { stage: "extracted", invoice, extracted };
  await sleep(2000);

  // Stage 03 + 04 — FILED + POSTED (real API call — /api/post does both)
  let bill_id = "DEMO-" + Math.floor(Math.random() * 9999);
  let archivePath = `archive/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, "0")}/${extracted.vendor_name.replace(/\s+/g, "-")}/${extracted.invoice_number || invoice.filename.replace(".jpg", "")}.pdf`;
  let sha1 = "demo" + Math.random().toString(36).slice(2, 10);
  let sandboxUrl = "";
  let approval_request_id: string | null = null;

  try {
    const postResp = await postInvoice(invoice.filename, extracted);
    bill_id = postResp.bill_id;
    archivePath =
      postResp.archive_path ||
      `archive/${extracted.vendor_name}/${bill_id}.pdf`;
    sha1 = postResp.sha1 || sha1;
    sandboxUrl = postResp.sandbox_url || "";
    approval_request_id = postResp.approval_request_id ?? null;
  } catch {
    // Continue in demo mode with synthetic data
  }

  yield { stage: "filed", invoice, path: archivePath, sha1 };
  await sleep(1800);

  yield {
    stage: "posted",
    invoice,
    bill_id,
    amount: extracted.total_amount,
    vendor: extracted.vendor_name,
    sandbox_url: sandboxUrl,
    approval_request_id,
  };
  await sleep(1800);

  // Stage 05 — AWAITING HUMAN
  yield {
    stage: "awaiting_human",
    invoice,
    bill_id,
    amount: extracted.total_amount,
    vendor: extracted.vendor_name,
    approval_request_id,
  };

  const decision = await awaitDecision(
    bill_id,
    extracted.total_amount,
    extracted.vendor_name
  );
  yield { stage: "decided", invoice, decision };
  await sleep(600);

  // Call the real decide endpoint if we have a real approval_request_id
  if (approval_request_id) {
    try {
      await decideApproval(
        approval_request_id,
        decision === "pay" ? "approved" : "rejected",
        decision === "pay" ? "Approved via cinema run" : "Held via cinema run"
      );
    } catch {
      // Non-fatal — demo continues
    }
  }

  // Stage 06 — SCHEDULED or HELD
  if (decision === "pay") {
    yield { stage: "scheduled", invoice, batch_id: makeBatchId() };
  } else {
    yield { stage: "held", invoice };
  }
  await sleep(1200);
}
