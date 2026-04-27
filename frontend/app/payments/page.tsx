import Link from "next/link";
import { HairlineRule } from "@/components/HairlineRule";
import { DoubleRule } from "@/components/DoubleRule";
import { StatBlock } from "@/components/StatBlock";
import { PaymentsClient } from "./PaymentsClient";
import type { PaymentSchedule } from "@/lib/types";

// ─── Server-side data fetch ───────────────────────────────────────────────────

const BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001/api";

async function getPaymentSchedule(): Promise<{
  schedule: PaymentSchedule | null;
  error: string | null;
}> {
  try {
    const res = await fetch(`${BASE}/payments/schedule`, { cache: "no-store" });
    if (!res.ok) throw new Error(`API ${res.status}`);
    const data: PaymentSchedule = await res.json();
    return { schedule: data, error: null };
  } catch (err) {
    return {
      schedule: null,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatCurrency(amount: string): string {
  const n = parseFloat(amount);
  if (isNaN(n)) return amount;
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  });
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function PaymentsPage() {
  const { schedule, error } = await getPaymentSchedule();

  const hasBills = (schedule?.bills?.length ?? 0) > 0;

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
          Payments
        </span>
      </div>

      {/* Page title block */}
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
          Stage 06 · Biweekly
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
          Payment Run
        </h1>

        <p
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontStyle: "italic",
            fontWeight: 300,
            fontSize: "1rem",
            color: "var(--ink-muted)",
          }}
        >
          Approved bills queued for the next scheduled bank submission.
        </p>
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

      {schedule && (
        <div style={{ padding: "0 0.5rem 3rem" }}>
          {/* ─── Countdown card ────────────────────────────────────────── */}
          <div
            style={{
              border: "1px solid var(--rule)",
              padding: "2.5rem",
              textAlign: "center",
              maxWidth: 480,
              margin: "0 auto 3rem",
              background: "var(--paper)",
            }}
          >
            <p
              style={{
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontSize: "0.62rem",
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                color: "var(--ink-faint)",
                fontWeight: 400,
                marginBottom: 12,
              }}
            >
              Next scheduled run
            </p>

            <p
              style={{
                fontFamily: "var(--font-fraunces), Georgia, serif",
                fontWeight: 700,
                fontSize: "clamp(1.75rem, 4vw, 2.75rem)",
                color: "var(--oxblood)",
                letterSpacing: "-0.02em",
                lineHeight: 1.1,
                marginBottom: 8,
              }}
            >
              {formatDate(schedule.next_run_date)}
            </p>

            <p
              className="tabular"
              style={{
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontStyle: "italic",
                fontWeight: 300,
                fontSize: "0.9rem",
                color: "var(--ink-muted)",
                marginBottom: 16,
              }}
            >
              {schedule.days_until_next_run === 0
                ? "Today"
                : schedule.days_until_next_run === 1
                ? "1 day from today"
                : `${schedule.days_until_next_run} days from today`}
            </p>

            <HairlineRule />

            <p
              style={{
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontStyle: "italic",
                fontSize: "0.72rem",
                color: "var(--ink-faint)",
                marginTop: 12,
              }}
            >
              Runs on the 15th and last day of each month
            </p>
          </div>

          {/* ─── Stats ─────────────────────────────────────────────────── */}
          {hasBills && (
            <div
              style={{
                display: "flex",
                gap: "3rem",
                padding: "0 0 2.5rem",
                flexWrap: "wrap",
              }}
            >
              <StatBlock
                label="Bills Queued"
                value={schedule.bills.length}
                sublabel="awaiting payment"
              />
              <StatBlock
                label="Grand Total"
                value={formatCurrency(schedule.total_amount)}
                sublabel="to be disbursed"
              />
            </div>
          )}

          {hasBills && <HairlineRule />}

          {/* ─── Section heading ────────────────────────────────────────── */}
          {hasBills && (
            <div style={{ padding: "1.75rem 0 1.25rem" }}>
              <h2
                style={{
                  fontFamily: "var(--font-fraunces), Georgia, serif",
                  fontWeight: 600,
                  fontSize: "1.25rem",
                  color: "var(--ink)",
                  letterSpacing: "-0.01em",
                  marginBottom: 4,
                }}
              >
                Bills for this run
              </h2>
              <p
                style={{
                  fontFamily: "var(--font-source-serif), Georgia, serif",
                  fontStyle: "italic",
                  fontWeight: 300,
                  fontSize: "0.8rem",
                  color: "var(--ink-muted)",
                }}
              >
                Approved by the designated approver and confirmed unpaid in QBO.
              </p>
            </div>
          )}

          {/* ─── Empty state ────────────────────────────────────────────── */}
          {!hasBills && (
            <div style={{ paddingTop: "1rem" }}>
              <p
                style={{
                  fontFamily: "var(--font-source-serif), Georgia, serif",
                  fontStyle: "italic",
                  color: "var(--ink-faint)",
                  fontSize: "0.95rem",
                }}
              >
                No bills awaiting payment. Once invoices are approved, they will
                appear here ready for submission.
              </p>
            </div>
          )}

          {/* ─── Interactive section (client) ───────────────────────────── */}
          <PaymentsClient schedule={schedule} />
        </div>
      )}
    </div>
  );
}
