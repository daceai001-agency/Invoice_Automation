"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { motion } from "motion/react";
import { RubberStamp } from "@/components/RubberStamp";
import { FieldRow } from "@/components/FieldRow";
import { HairlineRule } from "@/components/HairlineRule";
import { DoubleRule } from "@/components/DoubleRule";
import { AuditTimeline } from "@/components/AuditTimeline";
import { getInvoiceImageUrl, extractInvoice, postInvoice } from "@/lib/api";
import type { ExtractedFields, PostResponse } from "@/lib/types";

type Stage = "received" | "processing" | "extracted" | "posting" | "posted";

function DotSpinner() {
  return (
    <span className="dot-spinner" aria-label="Loading">
      <span />
      <span />
      <span />
    </span>
  );
}

function stampTextForStage(stage: Stage): string {
  switch (stage) {
    case "received": return "RECEIVED";
    case "processing": return "PROCESSING";
    case "extracted": return "EXTRACTED";
    case "posting": return "POSTING";
    case "posted": return "POSTED";
  }
}

function stampRotationForStage(stage: Stage): number {
  switch (stage) {
    case "received": return -3;
    case "processing": return 1;
    case "extracted": return 2;
    case "posting": return -1;
    case "posted": return -2;
  }
}

interface InvoiceReviewProps {
  filename: string;
}

export function InvoiceReview({ filename }: InvoiceReviewProps) {
  const [stage, setStage] = useState<Stage>("received");
  const [extracted, setExtracted] = useState<ExtractedFields | null>(null);
  const [editedFields, setEditedFields] = useState<Partial<ExtractedFields>>({});
  const [postResult, setPostResult] = useState<PostResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const imageUrl = getInvoiceImageUrl(filename);

  // Today's date for the eyebrow label
  const todayEyebrow = new Date()
    .toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    })
    .toUpperCase();

  // ─── Merged fields (extracted + any user edits) ──────────────────────────
  const mergedFields: ExtractedFields | null = extracted
    ? { ...extracted, ...editedFields }
    : null;

  function handleFieldChange(key: keyof ExtractedFields, value: string) {
    setEditedFields((prev) => ({ ...prev, [key]: value }));
  }

  // ─── Run extraction ───────────────────────────────────────────────────────
  async function handleExtract() {
    setStage("processing");
    setError(null);
    try {
      const result = await extractInvoice(filename);
      setExtracted(result.extracted);
      setEditedFields({});
      setStage("extracted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Extraction failed");
      setStage("received");
    }
  }

  // ─── Post to QBO ─────────────────────────────────────────────────────────
  async function handlePost() {
    if (!mergedFields) return;
    setStage("posting");
    setError(null);
    try {
      const result = await postInvoice(filename, mergedFields);
      setPostResult(result);
      setStage("posted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Posting failed");
      setStage("extracted");
    }
  }

  const stampText = stampTextForStage(stage);
  const stampRotation = stampRotationForStage(stage);
  const isLoading = stage === "processing" || stage === "posting";

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 1.5rem" }}>
      {/* ─── Masthead mini ───────────────────────────────────────────────── */}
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

      {/* ─── Breadcrumb ──────────────────────────────────────────────────── */}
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
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.82rem",
            color: "var(--ink-muted)",
            textDecoration: "none",
          }}
          onMouseEnter={(e) =>
            ((e.currentTarget as HTMLAnchorElement).style.color =
              "var(--ink)")
          }
          onMouseLeave={(e) =>
            ((e.currentTarget as HTMLAnchorElement).style.color =
              "var(--ink-muted)")
          }
        >
          <ArrowLeft size={13} />
          The Ledger
        </Link>

        <span style={{ color: "var(--rule)", fontSize: "0.8rem" }}>/</span>

        <span
          style={{
            fontFamily: "Courier New, Courier, monospace",
            fontSize: "0.75rem",
            color: "var(--ink-faint)",
          }}
        >
          {filename}
        </span>
      </div>

      {/* ─── Error banner ────────────────────────────────────────────────── */}
      {error && (
        <div
          style={{
            background: "var(--paper-deep)",
            borderLeft: "3px solid var(--oxblood)",
            padding: "0.75rem 1rem",
            margin: "1rem 0",
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.85rem",
            color: "var(--oxblood)",
          }}
        >
          {error}
        </div>
      )}

      {/* ─── Main two-column layout ───────────────────────────────────────── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "3rem",
          padding: "2rem 0.5rem",
          alignItems: "start",
        }}
        className="review-grid"
      >
        {/* ── LEFT: Invoice image ─────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3 }}
        >
          {/* Eyebrow above image */}
          <p
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontSize: "0.6rem",
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "var(--ink-faint)",
              fontWeight: 400,
              marginBottom: 10,
            }}
          >
            Received — {todayEyebrow}
          </p>

          <div
            className="postage-frame"
            style={{ padding: 8, position: "relative" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt={`Invoice: ${filename}`}
              style={{
                display: "block",
                width: "100%",
                height: "auto",
                maxHeight: "70vh",
                objectFit: "contain",
              }}
              onError={(e) => {
                const img = e.currentTarget as HTMLImageElement;
                img.style.display = "none";
                const parent = img.parentElement;
                if (parent) {
                  const ph = document.createElement("div");
                  ph.style.cssText =
                    "height:300px;display:flex;align-items:center;justify-content:center;color:var(--ink-faint);font-family:var(--font-source-serif),Georgia,serif;font-size:0.8rem;font-style:italic;";
                  ph.textContent = "Image unavailable";
                  parent.appendChild(ph);
                }
              }}
            />
          </div>

          {/* Filename below */}
          <p
            style={{
              marginTop: 8,
              fontFamily: "Courier New, Courier, monospace",
              fontSize: "0.65rem",
              color: "var(--ink-faint)",
              letterSpacing: "0.02em",
            }}
          >
            {filename}
          </p>
        </motion.div>

        {/* ── RIGHT: Ledger sheet ─────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, delay: 0.08 }}
          style={{ position: "relative" }}
        >
          {/* Stamp — top right of right column */}
          <div
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              zIndex: 1,
            }}
          >
            <RubberStamp
              text={stampText}
              rotation={stampRotation}
              size="md"
              animated
              date={
                stage === "posted" && postResult
                  ? `#${postResult.bill_id}`
                  : undefined
              }
            />
          </div>

          {/* Section title */}
          <h2
            style={{
              fontFamily: "var(--font-fraunces), Georgia, serif",
              fontWeight: 600,
              fontSize: "1.25rem",
              color: "var(--ink)",
              letterSpacing: "-0.01em",
              marginBottom: 4,
              paddingRight: "8rem", // avoid stamp
            }}
          >
            Invoice Details
          </h2>

          <p
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontStyle: "italic",
              fontWeight: 300,
              fontSize: "0.8rem",
              color: "var(--ink-muted)",
              marginBottom: 18,
            }}
          >
            {stage === "received"
              ? "Run extraction to populate fields."
              : stage === "processing"
              ? "Extracting via AI — please wait."
              : stage === "extracted" || stage === "posting"
              ? "Review extracted fields before posting."
              : "Posted to QuickBooks Online."}
          </p>

          <HairlineRule />

          {/* ── Fields ────────────────────────────────────────────────── */}
          <div style={{ marginTop: 0 }}>
            {mergedFields ? (
              <>
                <FieldRow
                  label="Vendor"
                  value={mergedFields.vendor_name}
                  editable={stage === "extracted"}
                  confidence={mergedFields.confidence}
                  onChange={(v) => handleFieldChange("vendor_name", v)}
                />
                <FieldRow
                  label="Invoice #"
                  value={mergedFields.invoice_number ?? ""}
                  editable={stage === "extracted"}
                  onChange={(v) => handleFieldChange("invoice_number", v)}
                />
                <FieldRow
                  label="Invoice Date"
                  value={mergedFields.invoice_date}
                  editable={stage === "extracted"}
                  onChange={(v) => handleFieldChange("invoice_date", v)}
                />
                {mergedFields.due_date && (
                  <FieldRow
                    label="Due Date"
                    value={mergedFields.due_date}
                    editable={stage === "extracted"}
                    onChange={(v) => handleFieldChange("due_date", v)}
                  />
                )}
                <FieldRow
                  label="Total Amount"
                  value={`${mergedFields.currency} ${mergedFields.total_amount}`}
                  isNum
                  editable={stage === "extracted"}
                  onChange={(v) => handleFieldChange("total_amount", v)}
                />
                {mergedFields.description && (
                  <FieldRow
                    label="Description"
                    value={mergedFields.description}
                    editable={stage === "extracted"}
                    onChange={(v) => handleFieldChange("description", v)}
                  />
                )}
              </>
            ) : (
              /* Placeholder rows */
              <>
                {["Vendor", "Invoice #", "Date", "Amount"].map((label) => (
                  <FieldRow key={label} label={label} value="" />
                ))}
              </>
            )}
          </div>

          {/* ── Actions ───────────────────────────────────────────────── */}
          <div style={{ marginTop: 24 }}>
            <HairlineRule />
            <div
              style={{
                paddingTop: 16,
                display: "flex",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              {/* Pre-extraction CTA */}
              {(stage === "received" || stage === "processing") && (
                <button
                  className="btn-primary"
                  onClick={handleExtract}
                  disabled={isLoading}
                >
                  {stage === "processing" ? (
                    <>
                      <DotSpinner />
                      Extracting
                    </>
                  ) : (
                    "Run Extraction"
                  )}
                </button>
              )}

              {/* Post CTA */}
              {(stage === "extracted" || stage === "posting") && (
                <>
                  <button
                    className="btn-primary"
                    onClick={handlePost}
                    disabled={stage === "posting"}
                  >
                    {stage === "posting" ? (
                      <>
                        <DotSpinner />
                        Posting
                      </>
                    ) : (
                      "Post to QuickBooks"
                    )}
                  </button>

                  <button
                    className="btn-ghost"
                    disabled={stage === "posting"}
                    onClick={() => {
                      setStage("received");
                      setExtracted(null);
                      setEditedFields({});
                      setError(null);
                    }}
                  >
                    Reject
                  </button>
                </>
              )}

              {/* Posted confirmation */}
              {stage === "posted" && postResult && (
                <div>
                  <p
                    style={{
                      fontFamily: "var(--font-source-serif), Georgia, serif",
                      fontSize: "0.875rem",
                      color: "var(--ink-muted)",
                      fontWeight: 400,
                    }}
                  >
                    Posted to QuickBooks Online · Bill #{postResult.bill_id}
                  </p>
                  <a
                    href={postResult.sandbox_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      fontFamily: "var(--font-source-serif), Georgia, serif",
                      fontSize: "0.8rem",
                      color: "var(--oxblood)",
                      textDecoration: "underline",
                      textDecorationColor: "var(--oxblood-faint)",
                      marginTop: 4,
                    }}
                  >
                    View in sandbox
                    <ExternalLink size={11} />
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Elapsed time note (after extraction) */}
          {extracted && stage !== "received" && (
            <p
              style={{
                marginTop: 12,
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontStyle: "italic",
                fontSize: "0.7rem",
                color: "var(--ink-faint)",
              }}
            >
              Extracted in {/* We don't store elapsed in state; just note confidence */}
              {Math.round(extracted.confidence * 100)}% confidence
            </p>
          )}
        </motion.div>
      </div>

      {/* Responsive single-column on small screens */}
      <style>{`
        @media (max-width: 680px) {
          .review-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>

      {/* ─── Audit trail ─────────────────────────────────────────────────── */}
      <div style={{ padding: "0 0.5rem" }}>
        <AuditTimeline
          filename={filename}
          sandboxUrl={postResult?.sandbox_url}
        />
      </div>

      {/* Bottom spacer */}
      <DoubleRule className="my-8" />
      <div style={{ height: 48 }} />
    </div>
  );
}
