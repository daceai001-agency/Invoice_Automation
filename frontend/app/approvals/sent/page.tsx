import { Fragment } from "react";
import Link from "next/link";
import { HairlineRule } from "@/components/HairlineRule";
import { DoubleRule } from "@/components/DoubleRule";
import type { ApprovalRequest } from "@/lib/types";

// ─── Server-side data fetch ───────────────────────────────────────────────────

const BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001/api";

async function getApprovals(): Promise<{
  requests: ApprovalRequest[];
  error: string | null;
}> {
  try {
    const res = await fetch(`${BASE}/approvals`, { cache: "no-store" });
    if (!res.ok) throw new Error(`API ${res.status}`);
    const data: { requests: ApprovalRequest[] } = await res.json();
    return { requests: data.requests ?? [], error: null };
  } catch (err) {
    return {
      requests: [],
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatSentAt(iso: string): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch {
    return iso;
  }
}

function formatAmount(amount: string): string {
  const n = parseFloat(amount);
  if (isNaN(n)) return amount;
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  });
}

// ─── Status tag ───────────────────────────────────────────────────────────────

function StatusTag({
  status,
}: {
  status: "pending" | "approved" | "rejected";
}) {
  const configs: Record<string, { text: string; color: string; bg: string; border: string }> = {
    pending: {
      text: "PENDING",
      color: "var(--oxblood)",
      bg: "var(--paper-deep)",
      border: "var(--oxblood-faint)",
    },
    approved: {
      text: "APPROVED",
      color: "#2D6A4F",
      bg: "#F0F7F4",
      border: "#52B788",
    },
    rejected: {
      text: "REJECTED",
      color: "var(--oxblood)",
      bg: "var(--paper-deep)",
      border: "var(--oxblood-faint)",
    },
  };

  const c = configs[status] ?? configs.pending;

  return (
    <span
      style={{
        fontFamily: "var(--font-source-serif), Georgia, serif",
        fontSize: "0.55rem",
        letterSpacing: "0.16em",
        textTransform: "uppercase",
        fontWeight: 600,
        color: c.color,
        background: c.bg,
        border: `1px solid ${c.border}`,
        padding: "2px 7px",
        display: "inline-block",
      }}
    >
      {c.text}
    </span>
  );
}

// ─── Decision stamp overlay ───────────────────────────────────────────────────

function DecisionStamp({
  status,
  decidedAt,
}: {
  status: "approved" | "rejected";
  decidedAt: string | null;
}) {
  const isApproved = status === "approved";
  const color = isApproved ? "#2D6A4F" : "var(--oxblood)";

  return (
    <div
      style={{
        position: "absolute",
        top: 16,
        right: 16,
        textAlign: "center",
        transform: "rotate(-8deg)",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          border: `2px solid ${color}`,
          outline: `1px solid ${color}`,
          outlineOffset: 3,
          padding: "6px 14px",
          display: "inline-flex",
          flexDirection: "column",
          alignItems: "center",
          opacity: 0.8,
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-fraunces), Georgia, serif",
            fontWeight: 700,
            fontSize: "0.75rem",
            letterSpacing: "0.2em",
            color,
            textTransform: "uppercase",
          }}
        >
          {isApproved ? "APPROVED ✓" : "REJECTED ✗"}
        </span>
        {decidedAt && (
          <span
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontSize: "0.5rem",
              letterSpacing: "0.08em",
              color,
              marginTop: 3,
              opacity: 0.75,
            }}
          >
            {formatSentAt(decidedAt)}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Email preview card ───────────────────────────────────────────────────────

function EmailCard({ req }: { req: ApprovalRequest }) {
  const isPending = req.status === "pending";
  const isDecided = !isPending;

  const emailMeta = [
    ["From", "invoice-automation@yourclient.com"],
    ["To", `${req.approver_email} · ${req.approver_name}`],
    ["Sent", formatSentAt(req.sent_at)],
  ];

  const bodyFields = [
    ["Vendor", req.vendor_name],
    ["Amount", formatAmount(req.total_amount)],
    ["Bill ID", `#${req.bill_id}`],
  ];

  return (
    <div
      style={{
        position: "relative",
        border: "1px solid var(--rule)",
        background: "var(--paper)",
        marginBottom: "1.75rem",
        padding: "1.5rem",
        paddingRight: isDecided ? "10rem" : "1.5rem",
      }}
    >
      {/* Decision stamp */}
      {isDecided && (
        <DecisionStamp
          status={req.status as "approved" | "rejected"}
          decidedAt={req.decided_at}
        />
      )}

      {/* Status eyebrow */}
      <div style={{ marginBottom: "0.875rem" }}>
        <StatusTag status={req.status as "pending" | "approved" | "rejected"} />
      </div>

      {/* Email metadata block */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "auto 1fr",
          gap: "4px 12px",
          marginBottom: "1rem",
          borderBottom: "1px solid var(--rule)",
          paddingBottom: "0.875rem",
        }}
      >
        {emailMeta.map(([label, value]) => (
          <Fragment key={label}>
            <span
              style={{
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontSize: "0.65rem",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: "var(--ink-faint)",
                fontWeight: 400,
                whiteSpace: "nowrap",
              }}
            >
              {label}:
            </span>
            <span
              style={{
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontSize: "0.75rem",
                color: "var(--ink-muted)",
              }}
            >
              {value}
            </span>
          </Fragment>
        ))}
      </div>

      {/* Subject */}
      <h3
        style={{
          fontFamily: "var(--font-fraunces), Georgia, serif",
          fontWeight: 600,
          fontSize: "1rem",
          color: "var(--ink)",
          letterSpacing: "-0.01em",
          marginBottom: "1.25rem",
        }}
      >
        Approval requested &mdash; {req.vendor_name}{" "}
        <span className="tabular">{formatAmount(req.total_amount)}</span> (Bill
        #{req.bill_id})
      </h3>

      {/* Body */}
      <div
        style={{
          fontFamily: "var(--font-source-serif), Georgia, serif",
          fontSize: "0.875rem",
          color: "var(--ink)",
          lineHeight: 1.65,
        }}
      >
        <p style={{ marginBottom: "0.875rem" }}>
          Hi {req.approver_name.split(" ")[0]},
        </p>
        <p style={{ marginBottom: "1.25rem" }}>
          Please review this invoice for approval:
        </p>

        {/* Mini fields table */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "80px 1fr",
            gap: "4px 16px",
            marginBottom: "1.5rem",
            paddingLeft: "1rem",
          }}
        >
          {bodyFields.map(([label, value]) => (
            <Fragment key={label}>
              <span
                style={{
                  fontSize: "0.8rem",
                  color: "var(--ink-muted)",
                  fontWeight: 400,
                }}
              >
                {label}:
              </span>
              <span
                className={label === "Amount" ? "tabular" : ""}
                style={{
                  fontSize: "0.8rem",
                  color: "var(--ink)",
                  fontWeight: 400,
                }}
              >
                {value}
              </span>
            </Fragment>
          ))}
        </div>

        {/* Action buttons */}
        <div style={{ display: "flex", gap: 10 }}>
          <Link
            href={`/approve/${encodeURIComponent(req.request_id)}`}
            style={{ textDecoration: "none" }}
          >
            <span
              className="btn-primary"
              style={{
                opacity: isDecided ? 0.45 : 1,
                pointerEvents: isDecided ? "none" : "auto",
                display: "inline-flex",
                alignItems: "center",
                fontSize: "0.8rem",
              }}
            >
              Approve
            </span>
          </Link>
          <Link
            href={`/approve/${encodeURIComponent(req.request_id)}`}
            style={{ textDecoration: "none" }}
          >
            <span
              className="btn-ghost"
              style={{
                opacity: isDecided ? 0.45 : 1,
                pointerEvents: isDecided ? "none" : "auto",
                display: "inline-flex",
                alignItems: "center",
                fontSize: "0.8rem",
              }}
            >
              Reject
            </span>
          </Link>
        </div>

        {/* Decision note if any */}
        {req.decision_note && (
          <p
            style={{
              marginTop: "1rem",
              fontStyle: "italic",
              fontSize: "0.78rem",
              color: "var(--ink-muted)",
            }}
          >
            Note: &ldquo;{req.decision_note}&rdquo;
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Section heading ──────────────────────────────────────────────────────────

function SectionHeading({
  title,
  count,
  sublabel,
}: {
  title: string;
  count: number;
  sublabel: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "baseline",
        gap: "0.75rem",
        marginBottom: "1.25rem",
      }}
    >
      <h2
        style={{
          fontFamily: "var(--font-fraunces), Georgia, serif",
          fontWeight: 600,
          fontSize: "1.1rem",
          color: "var(--ink)",
        }}
      >
        {title}
      </h2>
      <span
        style={{
          fontFamily: "var(--font-source-serif), Georgia, serif",
          fontStyle: "italic",
          fontSize: "0.8rem",
          color: "var(--ink-faint)",
        }}
      >
        {count} {sublabel}
      </span>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function ApprovalsPage() {
  const { requests, error } = await getApprovals();

  const pending = requests.filter((r) => r.status === "pending");
  const approved = requests.filter((r) => r.status === "approved");
  const rejected = requests.filter((r) => r.status === "rejected");

  const today = new Date()
    .toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    })
    .toUpperCase();

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 1.5rem" }}>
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
          href="/"
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.82rem",
            color: "var(--ink-muted)",
            textDecoration: "none",
          }}
        >
          ← The Ledger
        </Link>
        <span style={{ color: "var(--rule)", fontSize: "0.8rem" }}>/</span>
        <span
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.82rem",
            color: "var(--ink-faint)",
          }}
        >
          Approvals
        </span>
      </div>

      {/* Page title */}
      <div style={{ padding: "2.5rem 0.5rem 0" }}>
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
          Stage 05 · Outbox · {today}
        </p>

        <h1
          style={{
            fontFamily: "var(--font-fraunces), Georgia, serif",
            fontWeight: 700,
            fontStyle: "italic",
            fontSize: "clamp(2rem, 5vw, 3.5rem)",
            color: "var(--ink)",
            letterSpacing: "-0.02em",
            lineHeight: 1.05,
            marginBottom: 10,
          }}
        >
          Approvals
        </h1>

        {!error && (
          <p
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontStyle: "italic",
              fontWeight: 300,
              fontSize: "1rem",
              color: "var(--ink-muted)",
            }}
          >
            What we&rsquo;d have emailed approvers &middot;{" "}
            {pending.length} pending &middot;{" "}
            {approved.length + rejected.length} decided
          </p>
        )}
      </div>

      <DoubleRule className="mx-2 mt-6 mb-8" />

      {/* Error state */}
      {error && (
        <div style={{ padding: "3rem 0.5rem" }}>
          <p
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontStyle: "italic",
              color: "var(--ink-faint)",
              fontSize: "0.9rem",
            }}
          >
            Could not reach the backend. Start the API server and refresh.
          </p>
          <p
            style={{
              fontFamily: "Courier New, monospace",
              fontSize: "0.75rem",
              color: "var(--ink-faint)",
              marginTop: 8,
            }}
          >
            {error}
          </p>
        </div>
      )}

      {!error && requests.length === 0 && (
        <div style={{ padding: "3rem 0.5rem" }}>
          <p
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontStyle: "italic",
              color: "var(--ink-faint)",
              fontSize: "0.9rem",
            }}
          >
            No approval requests yet. Post an invoice to QuickBooks to generate
            one.
          </p>
        </div>
      )}

      {!error && requests.length > 0 && (
        <div style={{ padding: "0 0.5rem 3rem" }}>
          {/* Pending */}
          {pending.length > 0 && (
            <div style={{ marginBottom: "2.5rem" }}>
              <SectionHeading
                title="Pending"
                count={pending.length}
                sublabel="awaiting decision"
              />
              {pending.map((req) => (
                <EmailCard key={req.request_id} req={req} />
              ))}
            </div>
          )}

          {/* Approved */}
          {approved.length > 0 && (
            <div style={{ marginBottom: "2.5rem" }}>
              <SectionHeading
                title="Approved"
                count={approved.length}
                sublabel="confirmed"
              />
              {approved.map((req) => (
                <EmailCard key={req.request_id} req={req} />
              ))}
            </div>
          )}

          {/* Rejected */}
          {rejected.length > 0 && (
            <div style={{ marginBottom: "2.5rem" }}>
              <SectionHeading
                title="Rejected"
                count={rejected.length}
                sublabel="declined"
              />
              {rejected.map((req) => (
                <EmailCard key={req.request_id} req={req} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
