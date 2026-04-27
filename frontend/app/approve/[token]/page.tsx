import Link from "next/link";
import { DoubleRule } from "@/components/DoubleRule";
import { ApproveClient } from "./ApproveClient";
import type { ApprovalRequest } from "@/lib/types";

// ─── Server-side data fetch ───────────────────────────────────────────────────

const BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001/api";

async function getApproval(token: string): Promise<{
  request: ApprovalRequest | null;
  error: string | null;
}> {
  try {
    const res = await fetch(`${BASE}/approvals/${encodeURIComponent(token)}`, {
      cache: "no-store",
    });
    if (!res.ok) {
      if (res.status === 404) {
        return { request: null, error: "Approval request not found." };
      }
      throw new Error(`API ${res.status}`);
    }
    const data: ApprovalRequest = await res.json();
    return { request: data, error: null };
  } catch (err) {
    return {
      request: null,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

// ─── Page ─────────────────────────────────────────────────────────────────────

interface PageProps {
  params: Promise<{ token: string }>;
}

export default async function ApprovePage({ params }: PageProps) {
  const { token } = await params;
  const decoded = decodeURIComponent(token);
  const { request, error } = await getApproval(decoded);

  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: "0 1.5rem" }}>
      {/* Mini masthead */}
      <div style={{ borderTop: "1px solid var(--rule)", marginTop: 0 }} />
      <div
        style={{
          padding: "0.75rem 0.5rem",
          borderBottom: "1px solid var(--rule)",
        }}
      >
        <p
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.62rem",
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "var(--ink-faint)",
            textAlign: "center",
            fontWeight: 400,
          }}
        >
          Invoice Automation System — The Ledger
        </p>
      </div>

      {/* Breadcrumb */}
      <div
        style={{
          padding: "1.25rem 0.5rem",
          borderBottom: "1px solid var(--rule)",
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        <Link
          href="/approvals/sent"
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.82rem",
            color: "var(--ink-muted)",
            textDecoration: "none",
          }}
        >
          ← Approvals
        </Link>
        <span style={{ color: "var(--rule)", fontSize: "0.8rem" }}>/</span>
        <span
          style={{
            fontFamily: "Courier New, Courier, monospace",
            fontSize: "0.72rem",
            color: "var(--ink-faint)",
          }}
        >
          {decoded.slice(0, 16)}…
        </span>
      </div>

      {/* Page title */}
      <div style={{ padding: "2rem 0.5rem" }}>
        <p
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.62rem",
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "var(--ink-faint)",
            fontWeight: 400,
            marginBottom: 8,
          }}
        >
          Invoice Approval
        </p>

        <h1
          style={{
            fontFamily: "var(--font-fraunces), Georgia, serif",
            fontWeight: 700,
            fontStyle: "italic",
            fontSize: "clamp(1.5rem, 4vw, 2.5rem)",
            color: "var(--ink)",
            letterSpacing: "-0.02em",
            lineHeight: 1.1,
            marginBottom: 6,
          }}
        >
          {request ? request.vendor_name : "Review Invoice"}
        </h1>

        {request && (
          <p
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontStyle: "italic",
              fontWeight: 300,
              fontSize: "0.9rem",
              color: "var(--ink-muted)",
            }}
          >
            Please review and record your decision below.
          </p>
        )}
      </div>

      <DoubleRule className="mx-2 mb-8" />

      {/* Error state */}
      {error && (
        <div style={{ padding: "2rem 0.5rem 3rem" }}>
          <p
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontStyle: "italic",
              color: "var(--ink-faint)",
              fontSize: "0.9rem",
              marginBottom: 8,
            }}
          >
            {error}
          </p>
          <Link
            href="/approvals/sent"
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontSize: "0.82rem",
              color: "var(--oxblood)",
              textDecoration: "underline",
            }}
          >
            ← Back to Approvals
          </Link>
        </div>
      )}

      {/* Approval card */}
      {request && (
        <div style={{ padding: "0 0.5rem 3rem" }}>
          <ApproveClient request={request} />
        </div>
      )}
    </div>
  );
}
