"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ChevronDown } from "lucide-react";
import { HairlineRule } from "./HairlineRule";
import { fetchAuditTrail } from "@/lib/api";
import type { AuditEvent } from "@/lib/types";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  } catch {
    return iso;
  }
}

function stageLabel(stage: string): string {
  return stage.toUpperCase().replace(/_/g, " ");
}

function detailLines(event: AuditEvent): string[] {
  const d = event.details;
  const lines: string[] = [];

  switch (event.stage) {
    case "received":
      lines.push("invoice arrived in inbox");
      break;
    case "extracted": {
      const parts: string[] = [];
      if (d.model) parts.push(String(d.model));
      if (d.confidence !== undefined) parts.push(`confidence ${Number(d.confidence).toFixed(2)}`);
      if (d.elapsed_seconds !== undefined) parts.push(`${Number(d.elapsed_seconds).toFixed(1)}s`);
      if (parts.length) lines.push(parts.join(" · "));
      break;
    }
    case "filed": {
      if (d.archive_path) lines.push(String(d.archive_path));
      if (d.sha1) lines.push(`sha1 ${String(d.sha1).slice(0, 8)}…${String(d.sha1).slice(-3)}`);
      break;
    }
    case "posted_to_qbo": {
      const parts: string[] = [];
      if (d.bill_id) parts.push(`Bill #${d.bill_id}`);
      if (d.vendor_id) parts.push(`Vendor #${d.vendor_id}`);
      if (d.account_id) parts.push(`Account #${d.account_id}`);
      if (parts.length) lines.push(parts.join(" · "));
      if (d.sandbox_url) lines.push("→ View in sandbox");
      break;
    }
    case "sent_for_approval": {
      const parts: string[] = [];
      if (d.approver_email) parts.push(String(d.approver_email));
      if (d.approver_name) parts.push(String(d.approver_name));
      if (parts.length) lines.push(parts.join(" · "));
      break;
    }
    case "approved":
    case "rejected": {
      if (d.approver_email) lines.push(String(d.approver_email));
      if (d.note) lines.push(`"${d.note}"`);
      break;
    }
    default: {
      // Render any remaining details as key: value pairs
      for (const [k, v] of Object.entries(d)) {
        if (v !== null && v !== undefined && v !== "") {
          lines.push(`${k}: ${String(v)}`);
        }
      }
    }
  }

  return lines.filter(Boolean);
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function TimelineEvent({
  event,
  index,
  sandboxUrl,
}: {
  event: AuditEvent;
  index: number;
  sandboxUrl?: string;
}) {
  const lines = detailLines(event);

  return (
    <motion.div
      initial={{ opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05, duration: 0.25, ease: "easeOut" }}
      style={{ display: "flex", gap: 0, position: "relative" }}
    >
      {/* Left column: vertical line + dot */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          width: 24,
          flexShrink: 0,
          position: "relative",
        }}
      >
        {/* Dot */}
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            backgroundColor: "var(--oxblood)",
            border: "1px solid var(--oxblood-faint)",
            flexShrink: 0,
            marginTop: 3,
            zIndex: 1,
          }}
        />
        {/* Line below dot — stretches down */}
        <div
          style={{
            width: 1,
            flex: 1,
            backgroundColor: "var(--oxblood)",
            opacity: 0.25,
            minHeight: 24,
          }}
        />
      </div>

      {/* Right column: timestamp + stage + details */}
      <div style={{ flex: 1, paddingLeft: 14, paddingBottom: 24 }}>
        {/* Timestamp + stage on same line */}
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: "0.75rem",
            marginBottom: 4,
          }}
        >
          <span
            className="tabular"
            style={{
              fontFamily: "Courier New, Courier, monospace",
              fontSize: "0.62rem",
              color: "var(--ink-faint)",
              letterSpacing: "0.04em",
              flexShrink: 0,
            }}
          >
            {formatTime(event.timestamp)}
          </span>

          <span
            style={{
              fontFamily: "var(--font-fraunces), Georgia, serif",
              fontVariant: "small-caps",
              fontSize: "0.75rem",
              fontWeight: 600,
              color: "var(--ink)",
              letterSpacing: "0.06em",
            }}
          >
            {stageLabel(event.stage)}
          </span>
        </div>

        {/* Detail lines */}
        {lines.map((line, i) => (
          <p
            key={i}
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontStyle: "italic",
              fontWeight: 300,
              fontSize: "0.78rem",
              color: "var(--ink-muted)",
              lineHeight: 1.5,
              marginBottom: 2,
            }}
          >
            {event.stage === "posted_to_qbo" && line.startsWith("→ View") && sandboxUrl ? (
              <a
                href={sandboxUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "var(--oxblood)", textDecoration: "underline" }}
              >
                {line}
              </a>
            ) : (
              line
            )}
          </p>
        ))}
      </div>
    </motion.div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

interface AuditTimelineProps {
  filename: string;
  /** If the invoice was posted, pass the sandbox URL for the QBO link */
  sandboxUrl?: string;
}

export function AuditTimeline({ filename, sandboxUrl }: AuditTimelineProps) {
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || events.length > 0) return;
    setLoading(true);
    fetchAuditTrail(filename)
      .then((trail) => setEvents(trail.events))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load audit trail"))
      .finally(() => setLoading(false));
  }, [open, filename, events.length]);

  return (
    <div style={{ marginTop: 32 }}>
      <HairlineRule />

      {/* Toggle header */}
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          background: "none",
          border: "none",
          cursor: "pointer",
          padding: "1rem 0",
          display: "flex",
          alignItems: "center",
          gap: 8,
          width: "100%",
        }}
        aria-expanded={open}
      >
        <p
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.62rem",
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "var(--ink-faint)",
            fontWeight: 400,
          }}
        >
          Audit Trail
        </p>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          style={{ display: "inline-flex", color: "var(--ink-faint)", marginLeft: "auto" }}
        >
          <ChevronDown size={14} />
        </motion.span>
      </button>

      {/* Collapsible content */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="audit-content"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            style={{ overflow: "hidden" }}
          >
            <div style={{ paddingTop: 8, paddingBottom: 8 }}>
              {loading && (
                <p
                  style={{
                    fontFamily: "var(--font-source-serif), Georgia, serif",
                    fontStyle: "italic",
                    fontSize: "0.8rem",
                    color: "var(--ink-faint)",
                    padding: "0.5rem 0",
                  }}
                >
                  Loading…
                </p>
              )}

              {error && (
                <p
                  style={{
                    fontFamily: "var(--font-source-serif), Georgia, serif",
                    fontStyle: "italic",
                    fontSize: "0.8rem",
                    color: "var(--oxblood)",
                    padding: "0.5rem 0",
                  }}
                >
                  {error}
                </p>
              )}

              {!loading && !error && events.length === 0 && (
                <p
                  style={{
                    fontFamily: "var(--font-source-serif), Georgia, serif",
                    fontStyle: "italic",
                    fontSize: "0.8rem",
                    color: "var(--ink-faint)",
                    padding: "0.5rem 0",
                  }}
                >
                  No audit events recorded yet.
                </p>
              )}

              {!loading && events.length > 0 && (
                <div style={{ paddingLeft: 0, paddingTop: 8 }}>
                  {events.map((event, i) => (
                    <TimelineEvent
                      key={`${event.stage}-${event.timestamp}-${i}`}
                      event={event}
                      index={i}
                      sandboxUrl={sandboxUrl}
                    />
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
