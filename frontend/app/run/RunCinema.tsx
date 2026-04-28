"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Inbox,
  ScanSearch,
  FolderOpen,
  Printer,
  CircleDollarSign,
  CheckCircle,
  Volume2,
  VolumeX,
  Play,
  RefreshCw,
  LayoutDashboard,
} from "lucide-react";
import Link from "next/link";
import { DaceWordmark } from "@/components/DaceWordmark";
import { PipelineLane, type LaneStatus } from "@/components/PipelineLane";
import {
  runInvoice,
  type StageEvent,
  type SampledInvoice,
} from "@/lib/runOrchestrator";
import type { ExtractedFields } from "@/lib/types";
import {
  ensureAudioReady,
  playTypewriterClack,
  playPrinterClick,
  playCashRegister,
  playPaperRustle,
} from "@/lib/audio";
import { fetchSampleInvoices } from "@/lib/api";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type InvoiceStageStatus = {
  received: LaneStatus;
  extracted: LaneStatus;
  filed: LaneStatus;
  posted: LaneStatus;
  awaiting: LaneStatus;
  stamped: LaneStatus;
};

type InvoiceRunState = {
  invoice: SampledInvoice;
  stages: InvoiceStageStatus;
  extractedData: ExtractedFields | null;
  filedPath: string | null;
  sha1: string | null;
  billId: string | null;
  amount: string | null;
  vendor: string | null;
  decision: "pay" | "hold" | null;
  batchId: string | null;
  approvalRequestId: string | null;
};

type RunPhase =
  | "idle"
  | "running"
  | "awaiting_decision"
  | "complete";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(d: Date): string {
  return d
    .toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    })
    .toUpperCase();
}

function formatTime(d: Date): string {
  return d
    .toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
}

function calcNextBankRun(): string {
  const d = new Date();
  d.setDate(d.getDate() + ((3 - d.getDay() + 7) % 7 || 7)); // next Wednesday
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function TypedText({
  text,
  charDelay = 30,
  audioEnabled,
}: {
  text: string;
  charDelay?: number;
  audioEnabled: boolean;
}) {
  const [displayed, setDisplayed] = useState("");

  useEffect(() => {
    setDisplayed("");
    let i = 0;
    const id = setInterval(() => {
      if (i < text.length) {
        setDisplayed(text.slice(0, i + 1));
        if (audioEnabled && i % 3 === 0) playTypewriterClack();
        i++;
      } else {
        clearInterval(id);
      }
    }, charDelay);
    return () => clearInterval(id);
  }, [text, charDelay, audioEnabled]);

  return (
    <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.85rem" }}>
      {displayed}
      <motion.span
        animate={{ opacity: [1, 0] }}
        transition={{ duration: 0.5, repeat: Infinity }}
        style={{ display: "inline-block" }}
      >
        ▋
      </motion.span>
    </span>
  );
}

function ConfidenceTick({ value }: { value: number }) {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 700;
    const tick = () => {
      const elapsed = performance.now() - start;
      const t = Math.min(elapsed / duration, 1);
      setCurrent(Math.round(t * value * 100) / 100);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [value]);

  return (
    <span className="tabular" style={{ color: "var(--oxblood)", fontWeight: 600 }}>
      {current.toFixed(2)}
    </span>
  );
}

function ThermalReceipt({
  billId,
  vendor,
  amount,
  audioEnabled,
}: {
  billId: string;
  vendor: string;
  amount: string;
  audioEnabled: boolean;
}) {
  const lines = [
    "──── QUICKBOOKS ONLINE ────",
    `    BILL #${billId}`,
    `    VENDOR: ${vendor}`,
    `    ACCOUNT: Accounting`,
    `    AMOUNT: $${amount}`,
    "──────────────────────────",
  ];

  return (
    <motion.div
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      style={{
        background: "var(--paper)",
        border: "1px solid var(--rule)",
        boxShadow: "inset 0 2px 8px rgba(26,22,18,0.1), 0 2px 6px rgba(26,22,18,0.08)",
        padding: "1rem 1.25rem",
        display: "inline-block",
        minWidth: 260,
      }}
    >
      {lines.map((line, i) => (
        <ReceiptLine
          key={i}
          text={line}
          delay={i * 0.12}
          audioEnabled={audioEnabled}
        />
      ))}
    </motion.div>
  );
}

function ReceiptLine({
  text,
  delay,
  audioEnabled,
}: {
  text: string;
  delay: number;
  audioEnabled: boolean;
}) {
  const triggered = useRef(false);
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.18 }}
      onAnimationComplete={() => {
        if (!triggered.current) {
          triggered.current = true;
          if (audioEnabled) playPrinterClick();
        }
      }}
      style={{
        fontFamily: "var(--font-mono)",
        fontSize: "0.7rem",
        color: "var(--ink)",
        lineHeight: 1.9,
        whiteSpace: "pre",
      }}
    >
      {text}
    </motion.div>
  );
}

function WaxStamp({
  approved,
  audioEnabled,
}: {
  approved: boolean;
  audioEnabled: boolean;
}) {
  const triggered = useRef(false);
  return (
    <motion.div
      initial={{ scale: 1.5, rotate: -10, opacity: 0 }}
      animate={{ scale: 1, rotate: -3, opacity: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 18 }}
      onAnimationComplete={() => {
        if (!triggered.current) {
          triggered.current = true;
          if (audioEnabled) {
            if (approved) playCashRegister();
            else playPaperRustle();
          }
        }
      }}
      style={{ display: "inline-block" }}
    >
      <div
        className="stamp-box"
        style={{
          padding: "10px 22px",
          fontSize: "0.8rem",
          outlineOffset: "3px",
          color: approved ? "var(--oxblood)" : "var(--ink-faint)",
          borderColor: approved ? "var(--oxblood)" : "var(--ink-faint)",
          outlineColor: approved ? "var(--oxblood)" : "var(--ink-faint)",
        }}
      >
        <span style={{ letterSpacing: "0.2em" }}>
          {approved ? "✓ APPROVED" : "✗ HELD"}
        </span>
      </div>
    </motion.div>
  );
}

function Ticker({ message }: { message: string }) {
  const [shown, setShown] = useState(message);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisible(false);
    const t = setTimeout(() => {
      setShown(message);
      setVisible(true);
    }, 160);
    return () => clearTimeout(t);
  }, [message]);

  return (
    <div
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        background: "var(--oxblood)",
        padding: "0.5rem 1.5rem",
        zIndex: 50,
        display: "flex",
        alignItems: "center",
        gap: "1rem",
      }}
    >
      <span
        style={{
          fontSize: "0.6rem",
          letterSpacing: "0.18em",
          color: "rgba(248,244,237,0.6)",
          textTransform: "uppercase",
          fontFamily: "var(--font-source-serif), Georgia, serif",
          flexShrink: 0,
        }}
      >
        Pipeline
      </span>
      <AnimatePresence mode="wait">
        {visible && (
          <motion.span
            key={shown}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontStyle: "italic",
              fontSize: "0.8rem",
              color: "var(--paper)",
            }}
          >
            {shown}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lane content renderers
// ---------------------------------------------------------------------------

function ReceivedContent({ invoice }: { invoice: SampledInvoice }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -24, rotateY: -6 }}
      animate={{ opacity: 1, x: 0, rotateY: 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      style={{
        background: "var(--paper-deep)",
        border: "1px solid var(--rule)",
        padding: "0.75rem 1rem",
        display: "inline-block",
        maxWidth: 360,
      }}
    >
      <p
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: "0.8rem",
          color: "var(--ink)",
          margin: 0,
        }}
      >
        {invoice.filename}
      </p>
      <p
        style={{
          fontFamily: "var(--font-source-serif), Georgia, serif",
          fontSize: "0.7rem",
          color: "var(--ink-faint)",
          fontStyle: "italic",
          margin: "4px 0 0",
        }}
      >
        Vendor hint: {invoice.vendor_hint} · est. ${invoice.total_hint}
      </p>
    </motion.div>
  );
}

function ExtractedContent({
  extracted,
  audioEnabled,
}: {
  extracted: ExtractedFields;
  audioEnabled: boolean;
}) {
  const fields = [
    { label: "Vendor", value: extracted.vendor_name },
    { label: "Invoice #", value: extracted.invoice_number || "—" },
    { label: "Date", value: extracted.invoice_date },
    { label: "Total", value: `$${extracted.total_amount}` },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
      {fields.map((f) => (
        <div
          key={f.label}
          style={{ display: "flex", alignItems: "baseline", gap: "0.5rem" }}
        >
          <span
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontSize: "0.65rem",
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "var(--ink-faint)",
              width: 72,
              flexShrink: 0,
            }}
          >
            {f.label}
          </span>
          <TypedText
            text={f.value}
            charDelay={28}
            audioEnabled={audioEnabled}
          />
        </div>
      ))}
      <div
        style={{
          marginTop: "0.5rem",
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.65rem",
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: "var(--ink-faint)",
            width: 72,
          }}
        >
          Confidence
        </span>
        <ConfidenceTick value={extracted.confidence} />
      </div>
    </div>
  );
}

function FiledContent({
  path,
  sha1,
  vendor,
}: {
  path: string;
  sha1: string;
  vendor: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}
    >
      <motion.p
        initial={{ opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.15 }}
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: "0.75rem",
          color: "var(--ink-muted)",
          wordBreak: "break-all",
        }}
      >
        {path}
      </motion.p>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.35 }}
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: "0.62rem",
          color: "var(--ink-faint)",
        }}
      >
        SHA1 {sha1.slice(0, 8)}…{sha1.slice(-4)}
      </motion.p>
      {/* Card catalog tab */}
      <motion.div
        initial={{ y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.5 }}
        style={{
          background: "var(--oxblood)",
          color: "var(--paper)",
          padding: "3px 12px",
          display: "inline-block",
          fontSize: "0.6rem",
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          fontFamily: "var(--font-fraunces), Georgia, serif",
          fontWeight: 700,
          alignSelf: "flex-start",
        }}
      >
        {vendor}
      </motion.div>
    </motion.div>
  );
}

function PostedContent({
  billId,
  vendor,
  amount,
  audioEnabled,
}: {
  billId: string;
  vendor: string;
  amount: string;
  audioEnabled: boolean;
}) {
  return (
    <ThermalReceipt
      billId={billId}
      vendor={vendor}
      amount={amount}
      audioEnabled={audioEnabled}
    />
  );
}

function AwaitingContent({
  amount,
  vendor,
  onDecide,
}: {
  amount: string;
  vendor: string;
  onDecide: (d: "pay" | "hold") => void;
}) {
  const [clicked, setClicked] = useState<"pay" | "hold" | null>(null);

  return (
    <motion.div
      animate={{
        boxShadow: [
          "0 0 0px rgba(122,42,42,0)",
          "0 0 18px rgba(122,42,42,0.22)",
          "0 0 0px rgba(122,42,42,0)",
        ],
      }}
      transition={{ duration: 1.5, repeat: Infinity }}
      style={{
        padding: "1rem",
        borderRadius: 0,
        background: "rgba(122,42,42,0.04)",
      }}
    >
      <p
        style={{
          fontFamily: "var(--font-source-serif), Georgia, serif",
          fontSize: "1rem",
          fontStyle: "italic",
          color: "var(--ink)",
          marginBottom: "1.25rem",
        }}
      >
        Approve{" "}
        <strong
          style={{
            fontStyle: "normal",
            color: "var(--oxblood)",
            fontFamily: "var(--font-fraunces), Georgia, serif",
          }}
        >
          ${amount}
        </strong>{" "}
        payment to{" "}
        <strong style={{ fontStyle: "normal" }}>{vendor}</strong>?
      </p>

      <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={() => {
            if (!clicked) {
              setClicked("pay");
              onDecide("pay");
            }
          }}
          disabled={!!clicked}
          className="btn-primary"
        >
          {clicked === "pay" ? "✓ Approved" : `✓ Pay $${amount}`}
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={() => {
            if (!clicked) {
              setClicked("hold");
              onDecide("hold");
            }
          }}
          disabled={!!clicked}
          className="btn-ghost"
        >
          {clicked === "hold" ? "✗ Held" : "✗ Hold for review"}
        </motion.button>
      </div>
    </motion.div>
  );
}

function StampedContent({
  approved,
  batchId,
  audioEnabled,
}: {
  approved: boolean;
  batchId: string | null;
  audioEnabled: boolean;
}) {
  const nextRun = calcNextBankRun();
  return (
    <div
      style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}
    >
      <WaxStamp approved={approved} audioEnabled={audioEnabled} />
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        style={{
          fontFamily: "var(--font-source-serif), Georgia, serif",
          fontStyle: "italic",
          fontSize: "0.75rem",
          color: "var(--ink-faint)",
        }}
      >
        {approved
          ? `→ next bank run ${nextRun} · batch ${batchId}`
          : "→ flagged for manual review · no payment scheduled"}
      </motion.p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Delivery Card
// ---------------------------------------------------------------------------

function DeliveryCard({
  states,
  startTime,
  onReset,
}: {
  states: InvoiceRunState[];
  startTime: Date;
  onReset: () => void;
}) {
  const now = new Date();
  const elapsedSec = Math.round((now.getTime() - startTime.getTime()) / 1000);
  const approved = states.filter((s) => s.decision === "pay");
  const held = states.filter((s) => s.decision === "hold");

  const approvedTotal = approved.reduce(
    (sum, s) => sum + parseFloat(s.amount || "0"),
    0
  );
  const heldTotal = held.reduce(
    (sum, s) => sum + parseFloat(s.amount || "0"),
    0
  );
  const minutesSaved = Math.max(
    0,
    Math.round(states.length * 8 - elapsedSec / 60)
  );

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      style={{
        maxWidth: 560,
        margin: "4rem auto 6rem",
        borderTop: "3px double var(--rule)",
        borderBottom: "3px double var(--rule)",
        padding: "2.5rem 2rem",
        textAlign: "center",
      }}
    >
      <p
        className="tracking-eyebrow"
        style={{ color: "var(--ink-faint)", marginBottom: "0.5rem" }}
      >
        Run Delivered
      </p>
      <p
        style={{
          fontFamily: "var(--font-fraunces), Georgia, serif",
          fontWeight: 700,
          fontSize: "1.4rem",
          color: "var(--ink)",
          letterSpacing: "0.04em",
          marginBottom: "0.25rem",
        }}
      >
        {formatDate(now)}
      </p>
      <p
        style={{
          fontFamily: "var(--font-source-serif), Georgia, serif",
          fontStyle: "italic",
          color: "var(--ink-faint)",
          fontSize: "0.8rem",
          marginBottom: "2rem",
        }}
      >
        {formatTime(now)}
      </p>

      <div
        style={{
          borderTop: "1px solid var(--rule)",
          borderBottom: "1px solid var(--rule)",
          padding: "1.25rem 0",
          marginBottom: "2rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.5rem",
        }}
      >
        <p
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.9rem",
            color: "var(--ink-muted)",
          }}
        >
          {states.length} invoice{states.length !== 1 ? "s" : ""} processed in {elapsedSec} seconds
        </p>
        <p
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.9rem",
          }}
        >
          <span style={{ color: "var(--oxblood)", fontWeight: 600 }}>
            ${approvedTotal.toFixed(2)}
          </span>{" "}
          <span style={{ color: "var(--ink-muted)" }}>approved</span>
          {heldTotal > 0 && (
            <>
              {" "}
              <span style={{ color: "var(--ink-faint)" }}>·</span>{" "}
              <span style={{ color: "var(--ink-faint)" }}>
                ${heldTotal.toFixed(2)} held
              </span>
            </>
          )}
        </p>
        <p
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontStyle: "italic",
            fontSize: "0.8rem",
            color: "var(--ink-faint)",
          }}
        >
          Est.{" "}
          <span style={{ color: "var(--oxblood)" }}>
            {minutesSaved} minutes
          </span>{" "}
          of human time saved
        </p>
      </div>

      <div style={{ marginBottom: "2rem" }}>
        <p
          style={{
            fontFamily: "var(--font-fraunces), Georgia, serif",
            fontWeight: 700,
            fontSize: "0.9rem",
            color: "var(--oxblood)",
            letterSpacing: "0.15em",
            marginBottom: "0.25rem",
          }}
        >
          D · A · C · E
        </p>
        <p
          className="tracking-eyebrow"
          style={{
            color: "var(--ink-faint)",
            marginBottom: "1rem",
          }}
        >
          Design · Automate · Create · Elevate
        </p>
        <p
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontStyle: "italic",
            color: "var(--ink-muted)",
            fontSize: "0.875rem",
            marginBottom: "0.5rem",
          }}
        >
          Want this for your finance team?
        </p>
        <a
          href="mailto:hello@dace.agency"
          style={{
            fontFamily: "var(--font-fraunces), Georgia, serif",
            fontWeight: 700,
            color: "var(--oxblood)",
            textDecoration: "none",
            fontSize: "1rem",
            letterSpacing: "0.04em",
          }}
        >
          hello@dace.agency
        </a>
      </div>

      <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }}>
        <button onClick={onReset} className="btn-primary">
          <RefreshCw size={14} />
          Watch another run
        </button>
        <Link href="/" className="btn-ghost">
          <LayoutDashboard size={14} />
          Back to dashboard
        </Link>
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

const PENDING_STAGES: InvoiceStageStatus = {
  received: "pending",
  extracted: "pending",
  filed: "pending",
  posted: "pending",
  awaiting: "pending",
  stamped: "pending",
};

export default function RunCinema({
  initialInvoices,
}: {
  initialInvoices: SampledInvoice[];
}) {
  const [phase, setPhase] = useState<RunPhase>("idle");
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [invoices, setInvoices] = useState<SampledInvoice[]>(initialInvoices);
  const [invoiceStates, setInvoiceStates] = useState<InvoiceRunState[]>([]);
  const [currentInvoiceIdx, setCurrentInvoiceIdx] = useState(0);
  const [tickerMsg, setTickerMsg] = useState("Ready to begin automation.");
  const startTimeRef = useRef<Date>(new Date());

  // Each invoice has a pending promise resolver for the decision gate
  const decisionResolvers = useRef<
    Map<string, (d: "pay" | "hold") => void>
  >(new Map());

  const updateInvoiceState = useCallback(
    (filename: string, patch: Partial<InvoiceRunState>) => {
      setInvoiceStates((prev) =>
        prev.map((s) =>
          s.invoice.filename === filename ? { ...s, ...patch } : s
        )
      );
    },
    []
  );

  const updateStage = useCallback(
    (
      filename: string,
      stageKey: keyof InvoiceStageStatus,
      status: LaneStatus
    ) => {
      setInvoiceStates((prev) =>
        prev.map((s) =>
          s.invoice.filename === filename
            ? { ...s, stages: { ...s.stages, [stageKey]: status } }
            : s
        )
      );
    },
    []
  );

  const awaitDecision = useCallback(
    (bill_id: string, _amount: string, _vendor: string): Promise<"pay" | "hold"> => {
      return new Promise<"pay" | "hold">((resolve) => {
        decisionResolvers.current.set(bill_id, resolve);
      });
    },
    []
  );

  const handleDecide = useCallback(
    (filename: string, bill_id: string, decision: "pay" | "hold") => {
      const resolver = decisionResolvers.current.get(bill_id);
      if (resolver) {
        resolver(decision);
        decisionResolvers.current.delete(bill_id);
      }
      updateInvoiceState(filename, { decision });
    },
    [updateInvoiceState]
  );

  const processInvoice = useCallback(
    async (invoice: SampledInvoice, idx: number) => {
      setCurrentInvoiceIdx(idx);
      setTickerMsg(`Processing invoice ${invoice.filename}…`);

      for await (const event of runInvoice(invoice, awaitDecision)) {
        switch (event.stage) {
          case "received":
            updateStage(invoice.filename, "received", "active");
            setTickerMsg(`Receiving invoice from ${invoice.vendor_hint}…`);
            await new Promise((r) => setTimeout(r, 200));
            updateStage(invoice.filename, "received", "complete");
            updateStage(invoice.filename, "extracted", "active");
            setTickerMsg(`Reading invoice with GPT-4o-mini…`);
            break;

          case "extracted":
            updateInvoiceState(invoice.filename, {
              extractedData: event.extracted,
            });
            updateStage(invoice.filename, "extracted", "complete");
            updateStage(invoice.filename, "filed", "active");
            setTickerMsg(
              `Filing invoice for ${event.extracted.vendor_name}…`
            );
            break;

          case "filed":
            updateInvoiceState(invoice.filename, {
              filedPath: event.path,
              sha1: event.sha1,
            });
            updateStage(invoice.filename, "filed", "complete");
            updateStage(invoice.filename, "posted", "active");
            setTickerMsg(`Posting to QuickBooks…`);
            break;

          case "posted":
            updateInvoiceState(invoice.filename, {
              billId: event.bill_id,
              amount: event.amount,
              vendor: event.vendor,
              approvalRequestId: event.approval_request_id,
            });
            updateStage(invoice.filename, "posted", "complete");
            updateStage(invoice.filename, "awaiting", "active");
            setTickerMsg(
              `Awaiting your decision to pay $${event.amount} to ${event.vendor}…`
            );
            break;

          case "awaiting_human":
            setPhase("awaiting_decision");
            setTickerMsg("Awaiting your decision…");
            break;

          case "decided":
            updateStage(invoice.filename, "awaiting", "complete");
            updateStage(invoice.filename, "stamped", "active");
            setTickerMsg(
              event.decision === "pay"
                ? `Approved · scheduling payment…`
                : `Payment held for review.`
            );
            break;

          case "scheduled":
          case "held":
            updateInvoiceState(invoice.filename, {
              batchId:
                event.stage === "scheduled" ? event.batch_id : null,
            });
            updateStage(invoice.filename, "stamped", "complete");
            setPhase("running");
            break;
        }
      }
    },
    [awaitDecision, updateStage, updateInvoiceState]
  );

  const startRun = useCallback(async () => {
    if (audioEnabled) ensureAudioReady();
    startTimeRef.current = new Date();
    setPhase("running");

    const initialStates: InvoiceRunState[] = invoices.map((inv) => ({
      invoice: inv,
      stages: { ...PENDING_STAGES },
      extractedData: null,
      filedPath: null,
      sha1: null,
      billId: null,
      amount: null,
      vendor: null,
      decision: null,
      batchId: null,
      approvalRequestId: null,
    }));
    setInvoiceStates(initialStates);

    for (let i = 0; i < invoices.length; i++) {
      await processInvoice(invoices[i], i);
    }

    setPhase("complete");
    setTickerMsg("Run complete.");
  }, [invoices, processInvoice, audioEnabled]);

  const resetRun = useCallback(async () => {
    setPhase("idle");
    setInvoiceStates([]);
    setTickerMsg("Ready to begin automation.");
    try {
      const res = await fetchSampleInvoices(3);
      if (res.available) setInvoices(res.invoices);
    } catch {
      // Keep current invoices
    }
  }, []);

  return (
    <div
      style={{
        maxWidth: 820,
        margin: "0 auto",
        padding: "0 1.5rem",
        paddingBottom: "5rem", // room for ticker
      }}
    >
      {/* ─── DACE Masthead ───────────────────────────────────────────── */}
      <div
        style={{
          borderTop: "1px solid var(--rule)",
          marginBottom: 0,
        }}
      />

      <div
        style={{
          paddingTop: "2.5rem",
          paddingBottom: "2rem",
          textAlign: "center",
        }}
      >
        <DaceWordmark size="lg" />

        <div
          style={{
            width: 120,
            height: 1,
            background: "var(--oxblood)",
            margin: "1.25rem auto 0",
            opacity: 0.35,
          }}
        />
      </div>

      <div
        style={{
          borderTop: "3px double var(--rule)",
          borderBottom: "1px solid var(--rule)",
          padding: "1.75rem 0",
          textAlign: "center",
          marginBottom: "2.5rem",
        }}
      >
        <h2
          style={{
            fontFamily: "var(--font-fraunces), Georgia, serif",
            fontWeight: 700,
            fontSize: "clamp(1.5rem, 4vw, 2.25rem)",
            color: "var(--ink)",
            letterSpacing: "-0.01em",
            marginBottom: "0.5rem",
          }}
        >
          The Pipeline
        </h2>
        <p
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontStyle: "italic",
            fontSize: "1rem",
            color: "var(--ink-muted)",
            marginBottom: "0.5rem",
          }}
        >
          Watch your finance workflow run end to end.
        </p>
        <p
          className="tracking-eyebrow"
          style={{ color: "var(--ink-faint)" }}
        >
          Three randomly-selected invoices · ~50 seconds total
        </p>
      </div>

      {/* ─── Lineup ──────────────────────────────────────────────────── */}
      {phase === "idle" && invoices.length > 0 && (
        <div
          style={{
            border: "1px solid var(--rule)",
            padding: "1rem 1.25rem",
            marginBottom: "2rem",
            background: "var(--paper-deep)",
          }}
        >
          <p
            className="tracking-eyebrow"
            style={{ color: "var(--ink-faint)", marginBottom: "0.6rem" }}
          >
            Tonight&apos;s lineup
          </p>
          {invoices.map((inv) => (
            <div
              key={inv.filename}
              style={{
                display: "flex",
                gap: "0.75rem",
                alignItems: "baseline",
                marginBottom: "0.3rem",
              }}
            >
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "0.75rem",
                  color: "var(--ink-muted)",
                }}
              >
                {inv.filename}
              </span>
              <span
                style={{
                  fontFamily: "var(--font-source-serif), Georgia, serif",
                  fontStyle: "italic",
                  fontSize: "0.7rem",
                  color: "var(--ink-faint)",
                }}
              >
                {inv.vendor_hint} · ${inv.total_hint}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* ─── BEGIN BUTTON ────────────────────────────────────────────── */}
      {phase === "idle" && (
        <div
          style={{
            textAlign: "center",
            marginBottom: "3rem",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={startRun}
            className="btn-primary"
            style={{ fontSize: "0.9rem", padding: "0.875rem 2.5rem", gap: "0.625rem" }}
          >
            <Play size={16} />
            Begin Automation
          </motion.button>

          <button
            onClick={() => {
              const next = !audioEnabled;
              setAudioEnabled(next);
              if (next) ensureAudioReady();
            }}
            title={audioEnabled ? "Mute audio" : "Enable audio"}
            style={{
              background: "transparent",
              border: "1px solid var(--rule)",
              padding: "0.5rem",
              cursor: "pointer",
              color: audioEnabled ? "var(--oxblood)" : "var(--ink-faint)",
              display: "flex",
              alignItems: "center",
            }}
          >
            {audioEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        </div>
      )}

      {/* ─── Pipeline ────────────────────────────────────────────────── */}
      {invoiceStates.length > 0 && (
        <>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "1rem",
              marginBottom: "1.5rem",
            }}
          >
            <div
              style={{
                flex: 1,
                height: 1,
                background: "var(--rule)",
              }}
            />
            <span
              className="tracking-eyebrow"
              style={{ color: "var(--ink-faint)", flexShrink: 0 }}
            >
              Pipeline
            </span>
            <div style={{ flex: 1, height: 1, background: "var(--rule)" }} />
          </div>

          {invoiceStates.map((state, invIdx) => (
            <div
              key={state.invoice.filename}
              style={{
                marginBottom: "2.5rem",
                border: "1px solid var(--rule)",
                background:
                  invIdx === currentInvoiceIdx
                    ? "var(--paper)"
                    : "rgba(212,204,184,0.15)",
                opacity: invIdx > currentInvoiceIdx ? 0.4 : 1,
              }}
            >
              {/* Invoice header */}
              <div
                style={{
                  borderBottom: "1px solid var(--rule)",
                  padding: "0.6rem 1rem",
                  background: "var(--paper-deep)",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                }}
              >
                <span
                  className="tracking-eyebrow"
                  style={{ color: "var(--ink-faint)", fontSize: "0.55rem" }}
                >
                  Invoice {invIdx + 1} of {invoiceStates.length}
                </span>
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.75rem",
                    color: "var(--ink-muted)",
                  }}
                >
                  {state.invoice.filename}
                </span>
              </div>

              {/* Stage 01 — RECEIVED */}
              <PipelineLane
                number="01"
                title="Received"
                icon={<Inbox size={16} />}
                status={state.stages.received}
              >
                {state.stages.received !== "pending" && (
                  <ReceivedContent invoice={state.invoice} />
                )}
              </PipelineLane>

              {/* Stage 02 — EXTRACTED */}
              <PipelineLane
                number="02"
                title="Extracted"
                icon={<ScanSearch size={16} />}
                status={state.stages.extracted}
              >
                {state.stages.extracted === "active" && (
                  <div className="dot-spinner">
                    <span /><span /><span />
                  </div>
                )}
                {state.stages.extracted === "complete" &&
                  state.extractedData && (
                    <ExtractedContent
                      extracted={state.extractedData}
                      audioEnabled={audioEnabled}
                    />
                  )}
              </PipelineLane>

              {/* Stage 03 — FILED */}
              <PipelineLane
                number="03"
                title="Filed"
                icon={<FolderOpen size={16} />}
                status={state.stages.filed}
              >
                {state.stages.filed !== "pending" &&
                  state.filedPath && (
                    <FiledContent
                      path={state.filedPath}
                      sha1={state.sha1 || "demo"}
                      vendor={
                        state.extractedData?.vendor_name ||
                        state.invoice.vendor_hint
                      }
                    />
                  )}
              </PipelineLane>

              {/* Stage 04 — POSTED */}
              <PipelineLane
                number="04"
                title="Posted to QBO"
                icon={<Printer size={16} />}
                status={state.stages.posted}
              >
                {state.stages.posted !== "pending" &&
                  state.billId && (
                    <PostedContent
                      billId={state.billId}
                      vendor={state.vendor || state.invoice.vendor_hint}
                      amount={state.amount || state.invoice.total_hint}
                      audioEnabled={audioEnabled}
                    />
                  )}
              </PipelineLane>

              {/* Stage 05 — HUMAN APPROVAL */}
              <PipelineLane
                number="05"
                title="Human Approval"
                icon={<CircleDollarSign size={16} />}
                status={state.stages.awaiting}
              >
                {state.stages.awaiting === "active" &&
                  state.billId && (
                    <AwaitingContent
                      amount={state.amount || state.invoice.total_hint}
                      vendor={state.vendor || state.invoice.vendor_hint}
                      onDecide={(d) =>
                        handleDecide(
                          state.invoice.filename,
                          state.billId!,
                          d
                        )
                      }
                    />
                  )}
                {state.stages.awaiting === "complete" &&
                  state.decision && (
                    <p
                      style={{
                        fontFamily:
                          "var(--font-source-serif), Georgia, serif",
                        fontStyle: "italic",
                        fontSize: "0.8rem",
                        color: "var(--ink-faint)",
                      }}
                    >
                      Decision recorded:{" "}
                      <strong style={{ color: state.decision === "pay" ? "var(--oxblood)" : "var(--ink-muted)" }}>
                        {state.decision === "pay" ? "Pay" : "Hold"}
                      </strong>
                    </p>
                  )}
              </PipelineLane>

              {/* Stage 06 — STAMPED */}
              <PipelineLane
                number="06"
                title={
                  state.decision === "pay"
                    ? "Scheduled for Payment"
                    : state.decision === "hold"
                    ? "Held"
                    : "Outcome"
                }
                icon={<CheckCircle size={16} />}
                status={state.stages.stamped}
              >
                {state.stages.stamped !== "pending" &&
                  state.decision && (
                    <StampedContent
                      approved={state.decision === "pay"}
                      batchId={state.batchId}
                      audioEnabled={audioEnabled}
                    />
                  )}
              </PipelineLane>
            </div>
          ))}
        </>
      )}

      {/* ─── Delivery Card ───────────────────────────────────────────── */}
      {phase === "complete" && (
        <DeliveryCard
          states={invoiceStates}
          startTime={startTimeRef.current}
          onReset={resetRun}
        />
      )}

      {/* ─── Sportscaster ticker ─────────────────────────────────────── */}
      {phase !== "idle" && <Ticker message={tickerMsg} />}
    </div>
  );
}
