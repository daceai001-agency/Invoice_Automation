"use client";

import { useState } from "react";
import { HairlineRule } from "@/components/HairlineRule";
import { DoubleRule } from "@/components/DoubleRule";
import { submitPayments, bankFileUrl } from "@/lib/api";
import type { PaymentSchedule } from "@/lib/types";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatCurrency(amount: string): string {
  const n = parseFloat(amount);
  if (isNaN(n)) return amount;
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  });
}

function formatDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateShort(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// ─── Component ────────────────────────────────────────────────────────────────

interface PaymentsClientProps {
  schedule: PaymentSchedule;
}

export function PaymentsClient({ schedule }: PaymentsClientProps) {
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [toastError, setToastError] = useState(false);

  async function handleSubmit() {
    setSubmitting(true);
    setToast(null);
    try {
      const result = await submitPayments();
      const total = formatCurrency(result.total_amount);
      setToast(
        `Submitted · Batch ${result.batch_id} · ${result.bill_count} bill${result.bill_count !== 1 ? "s" : ""} · ${total}`
      );
      setToastError(false);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Submission failed");
      setToastError(true);
    } finally {
      setSubmitting(false);
    }
  }

  const bills = schedule.bills ?? [];
  const hasBills = bills.length > 0;

  return (
    <>
      {/* ─── Toast / confirmation banner ──────────────────────────── */}
      {toast && (
        <div
          style={{
            background: toastError ? "var(--paper-deep)" : "var(--paper-deep)",
            borderLeft: `3px solid ${toastError ? "var(--oxblood)" : "var(--ink)"}`,
            padding: "0.875rem 1.25rem",
            margin: "0 0 2rem",
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.85rem",
            color: toastError ? "var(--oxblood)" : "var(--ink)",
            fontStyle: "italic",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span>{toast}</span>
          <button
            onClick={() => setToast(null)}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "var(--ink-faint)",
              fontSize: "1rem",
              lineHeight: 1,
              padding: "0 4px",
            }}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      {/* ─── Bills table ──────────────────────────────────────────── */}
      {hasBills && (
        <div style={{ marginBottom: "2rem" }}>
          {/* Table header */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "2fr 80px 100px 1fr 100px",
              gap: "1rem",
              padding: "0 0 0.625rem",
            }}
          >
            {["Vendor", "Bill #", "Invoice Date", "Approved By", "Amount"].map(
              (col, i) => (
                <p
                  key={col}
                  style={{
                    fontFamily: "var(--font-source-serif), Georgia, serif",
                    fontSize: "0.6rem",
                    letterSpacing: "0.18em",
                    textTransform: "uppercase",
                    color: "var(--ink-faint)",
                    fontWeight: 400,
                    textAlign: i === 4 ? "right" : "left",
                  }}
                >
                  {col}
                </p>
              )
            )}
          </div>

          <HairlineRule />

          {/* Rows */}
          {bills.map((bill) => (
            <div key={bill.bill_id}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "2fr 80px 100px 1fr 100px",
                  gap: "1rem",
                  padding: "0.75rem 0",
                  alignItems: "center",
                }}
              >
                <span
                  style={{
                    fontFamily: "var(--font-source-serif), Georgia, serif",
                    fontSize: "0.9rem",
                    color: "var(--ink)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {bill.vendor_name}
                </span>

                <span
                  className="tabular"
                  style={{
                    fontFamily: "var(--font-source-serif), Georgia, serif",
                    fontSize: "0.82rem",
                    color: "var(--ink-muted)",
                  }}
                >
                  #{bill.bill_id}
                </span>

                <span
                  style={{
                    fontFamily: "var(--font-source-serif), Georgia, serif",
                    fontSize: "0.82rem",
                    color: "var(--ink-muted)",
                  }}
                >
                  {formatDateShort(bill.txn_date)}
                </span>

                <span
                  style={{
                    fontFamily: "var(--font-source-serif), Georgia, serif",
                    fontSize: "0.78rem",
                    color: "var(--ink-faint)",
                    fontStyle: "italic",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {bill.approved_by}
                </span>

                <span
                  className="tabular"
                  style={{
                    fontFamily: "var(--font-source-serif), Georgia, serif",
                    fontSize: "0.9rem",
                    color: "var(--ink)",
                    fontWeight: 600,
                    textAlign: "right",
                  }}
                >
                  {formatCurrency(bill.total_amount)}
                </span>
              </div>
              <HairlineRule />
            </div>
          ))}

          {/* Total row */}
          <DoubleRule />
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "2fr 80px 100px 1fr 100px",
              gap: "1rem",
              padding: "0.75rem 0",
              alignItems: "center",
            }}
          >
            <span
              style={{
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontSize: "0.62rem",
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                color: "var(--ink-faint)",
                gridColumn: "1 / 5",
              }}
            >
              Total · {bills.length} bill{bills.length !== 1 ? "s" : ""}
            </span>
            <span
              className="tabular"
              style={{
                fontFamily: "var(--font-fraunces), Georgia, serif",
                fontSize: "1.1rem",
                fontWeight: 700,
                color: "var(--oxblood)",
                textAlign: "right",
              }}
            >
              {formatCurrency(schedule.total_amount)}
            </span>
          </div>
        </div>
      )}

      {/* ─── Actions row ──────────────────────────────────────────── */}
      {hasBills && (
        <div
          style={{
            display: "flex",
            gap: 12,
            alignItems: "center",
            flexWrap: "wrap",
            paddingTop: 8,
          }}
        >
          <a
            href={bankFileUrl()}
            download
            className="btn-primary"
            style={{ textDecoration: "none" }}
          >
            Generate Bank File
          </a>

          <button
            className="btn-ghost"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting ? "Submitting…" : "Submit to Bank"}
          </button>
        </div>
      )}
    </>
  );
}
