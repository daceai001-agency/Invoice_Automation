"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { HairlineRule } from "@/components/HairlineRule";
import { DoubleRule } from "@/components/DoubleRule";
import { decideApproval, getInvoiceImageUrl } from "@/lib/api";
import type { ApprovalRequest } from "@/lib/types";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatAmount(amount: string): string {
  const n = parseFloat(amount);
  if (isNaN(n)) return amount;
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  });
}

function formatDateTime(iso: string | null): string {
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

// ─── Stamp animation ─────────────────────────────────────────────────────────

function DecisionStamp({
  decision,
  timestamp,
  animate: shouldAnimate = false,
}: {
  decision: "approved" | "rejected";
  timestamp: string | null;
  animate?: boolean;
}) {
  const isApproved = decision === "approved";
  const color = isApproved ? "#2D6A4F" : "var(--oxblood)";

  return (
    <AnimatePresence>
      <motion.div
        key={decision}
        initial={shouldAnimate ? { opacity: 0, scale: 2.5, rotate: -15 } : false}
        animate={{ opacity: 1, scale: 1, rotate: -3 }}
        transition={
          shouldAnimate
            ? { duration: 0.35, ease: [0.22, 1, 0.36, 1] }
            : { duration: 0 }
        }
        style={{
          display: "inline-flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 6,
          transformOrigin: "center",
        }}
      >
        <div
          style={{
            border: `2px solid ${color}`,
            outline: `1px solid ${color}`,
            outlineOffset: 4,
            padding: "14px 28px",
            display: "inline-flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 6,
            opacity: 0.88,
          }}
        >
          <span
            style={{
              fontFamily: "var(--font-fraunces), Georgia, serif",
              fontWeight: 700,
              fontSize: "1.35rem",
              letterSpacing: "0.2em",
              color,
              textTransform: "uppercase",
            }}
          >
            {isApproved ? "APPROVED ✓" : "REJECTED ✗"}
          </span>
          {timestamp && (
            <span
              style={{
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontSize: "0.6rem",
                letterSpacing: "0.12em",
                color,
                opacity: 0.7,
              }}
            >
              {formatDateTime(timestamp)}
            </span>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

interface ApproveClientProps {
  request: ApprovalRequest;
}

export function ApproveClient({ request: initialRequest }: ApproveClientProps) {
  const [request, setRequest] = useState(initialRequest);
  const [note, setNote] = useState("");
  const [processing, setProcessing] = useState<"approved" | "rejected" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [justDecided, setJustDecided] = useState(false);

  const isDecided = request.status !== "pending";
  const imageUrl = getInvoiceImageUrl(request.invoice_filename);

  async function handleDecide(decision: "approved" | "rejected") {
    setProcessing(decision);
    setError(null);
    try {
      const updated = await decideApproval(request.request_id, decision, note || undefined);
      setRequest(updated as ApprovalRequest);
      setJustDecided(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed");
    } finally {
      setProcessing(null);
    }
  }

  return (
    <div>
      {/* ─── Error banner ────────────────────────────────────────────── */}
      {error && (
        <div
          style={{
            background: "var(--paper-deep)",
            borderLeft: "3px solid var(--oxblood)",
            padding: "0.75rem 1rem",
            marginBottom: "1.5rem",
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.85rem",
            color: "var(--oxblood)",
          }}
        >
          {error}
        </div>
      )}

      {/* ─── Decision stamp (shown when decided) ──────────────────── */}
      {isDecided && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          style={{
            display: "flex",
            justifyContent: "center",
            marginBottom: "2rem",
          }}
        >
          <DecisionStamp
            decision={request.status as "approved" | "rejected"}
            timestamp={request.decided_at}
            animate={justDecided}
          />
        </motion.div>
      )}

      {/* ─── Card ─────────────────────────────────────────────────── */}
      <div
        style={{
          border: "1px solid var(--rule)",
          background: "var(--paper)",
          padding: "2rem",
          maxWidth: 640,
          margin: "0 auto",
        }}
      >
        {/* Vendor name + amount header */}
        <div style={{ marginBottom: "1.5rem" }}>
          <h2
            style={{
              fontFamily: "var(--font-fraunces), Georgia, serif",
              fontWeight: 700,
              fontSize: "clamp(1.4rem, 3vw, 2rem)",
              color: "var(--ink)",
              letterSpacing: "-0.01em",
              marginBottom: 8,
            }}
          >
            {request.vendor_name}
          </h2>
          <p
            className="tabular"
            style={{
              fontFamily: "var(--font-fraunces), Georgia, serif",
              fontWeight: 600,
              fontSize: "1.4rem",
              color: "var(--oxblood)",
              letterSpacing: "-0.01em",
            }}
          >
            {formatAmount(request.total_amount)}
          </p>
        </div>

        <HairlineRule />

        {/* Mini-fields row */}
        <div
          style={{
            display: "flex",
            gap: "2rem",
            padding: "1rem 0",
            flexWrap: "wrap",
          }}
        >
          {[
            ["Bill ID", `#${request.bill_id}`],
            ["Approver", request.approver_name],
            ["Email", request.approver_email],
          ].map(([label, value]) => (
            <div key={label}>
              <p
                style={{
                  fontFamily: "var(--font-source-serif), Georgia, serif",
                  fontSize: "0.58rem",
                  letterSpacing: "0.16em",
                  textTransform: "uppercase",
                  color: "var(--ink-faint)",
                  fontWeight: 400,
                  marginBottom: 4,
                }}
              >
                {label}
              </p>
              <p
                style={{
                  fontFamily: "var(--font-source-serif), Georgia, serif",
                  fontSize: "0.82rem",
                  color: "var(--ink-muted)",
                }}
              >
                {value}
              </p>
            </div>
          ))}
        </div>

        <HairlineRule />

        {/* Invoice image preview */}
        <div style={{ margin: "1.5rem 0" }}>
          <p
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontSize: "0.58rem",
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              color: "var(--ink-faint)",
              fontWeight: 400,
              marginBottom: 8,
            }}
          >
            Invoice Document
          </p>

          <div
            className="postage-frame"
            style={{ padding: 6, maxHeight: 400, overflow: "hidden" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt={`Invoice: ${request.invoice_filename}`}
              style={{
                display: "block",
                width: "100%",
                height: "auto",
                maxHeight: 390,
                objectFit: "contain",
              }}
              onError={(e) => {
                const img = e.currentTarget as HTMLImageElement;
                img.style.display = "none";
                const parent = img.parentElement;
                if (parent) {
                  const ph = document.createElement("div");
                  ph.style.cssText =
                    "height:160px;display:flex;align-items:center;justify-content:center;color:var(--ink-faint);font-family:var(--font-source-serif),Georgia,serif;font-size:0.8rem;font-style:italic;";
                  ph.textContent = "Preview unavailable";
                  parent.appendChild(ph);
                }
              }}
            />
          </div>

          <p
            style={{
              fontFamily: "Courier New, Courier, monospace",
              fontSize: "0.6rem",
              color: "var(--ink-faint)",
              marginTop: 4,
            }}
          >
            {request.invoice_filename}
          </p>
        </div>

        <HairlineRule />

        {/* Note textarea */}
        {!isDecided && (
          <div style={{ margin: "1.25rem 0" }}>
            <label
              htmlFor="approval-note"
              style={{
                display: "block",
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontSize: "0.6rem",
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                color: "var(--ink-faint)",
                fontWeight: 400,
                marginBottom: 8,
              }}
            >
              Add a note (optional)
            </label>
            <textarea
              id="approval-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="Any comments for the record…"
              style={{
                width: "100%",
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontSize: "0.85rem",
                color: "var(--ink)",
                background: "transparent",
                border: "1px solid var(--rule)",
                padding: "0.625rem 0.875rem",
                outline: "none",
                resize: "vertical",
                boxSizing: "border-box",
              }}
            />
          </div>
        )}

        {/* Decision note display */}
        {isDecided && request.decision_note && (
          <div style={{ margin: "1.25rem 0" }}>
            <p
              style={{
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontSize: "0.6rem",
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                color: "var(--ink-faint)",
                fontWeight: 400,
                marginBottom: 4,
              }}
            >
              Note on file
            </p>
            <p
              style={{
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontStyle: "italic",
                fontSize: "0.875rem",
                color: "var(--ink-muted)",
              }}
            >
              &ldquo;{request.decision_note}&rdquo;
            </p>
          </div>
        )}

        <DoubleRule />

        {/* Action buttons */}
        <div
          style={{
            display: "flex",
            gap: 12,
            paddingTop: "1.25rem",
            flexWrap: "wrap",
          }}
        >
          {!isDecided ? (
            <>
              <button
                className="btn-primary"
                onClick={() => handleDecide("approved")}
                disabled={!!processing}
              >
                {processing === "approved" ? "Approving…" : "Approve"}
              </button>
              <button
                className="btn-ghost"
                onClick={() => handleDecide("rejected")}
                disabled={!!processing}
              >
                {processing === "rejected" ? "Rejecting…" : "Reject"}
              </button>
            </>
          ) : (
            <p
              style={{
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontStyle: "italic",
                fontSize: "0.82rem",
                color: "var(--ink-muted)",
              }}
            >
              Decided {formatDateTime(request.decided_at)} — by{" "}
              {request.approver_name}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
