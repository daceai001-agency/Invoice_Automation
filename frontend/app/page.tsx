import { Suspense } from "react";
import Link from "next/link";
import { fetchInbox, fetchPostedBills } from "@/lib/api";
import { Header } from "@/components/Header";
import { NavLinks } from "@/components/NavLinks";
import { StatBlock } from "@/components/StatBlock";
import { HairlineRule } from "@/components/HairlineRule";
import { DoubleRule } from "@/components/DoubleRule";
import { InvoiceCard } from "@/components/InvoiceCard";
import type { InvoiceListItem, PostedBill } from "@/lib/types";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDateLabel(date: Date): string {
  return date
    .toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    })
    .toUpperCase();
}

function isToday(dateStr: string): boolean {
  const today = new Date();
  const d = new Date(dateStr + "T00:00:00");
  return (
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
  );
}

// ─── Data fetching ────────────────────────────────────────────────────────────

const BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001/api";

async function getDashboardData(): Promise<{
  invoices: InvoiceListItem[];
  total: number;
  postedBills: PostedBill[];
  pendingApprovals: number;
  error: string | null;
}> {
  try {
    const [inboxData, postedData, approvalsData] = await Promise.allSettled([
      fetchInbox(50),
      fetchPostedBills(),
      fetch(`${BASE}/approvals?status=pending`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : { requests: [] }))
        .then((d: { requests: unknown[] }) => d.requests?.length ?? 0),
    ]);

    const invoices =
      inboxData.status === "fulfilled" ? inboxData.value.invoices : [];
    const total =
      inboxData.status === "fulfilled" ? inboxData.value.total : 0;
    const postedBills =
      postedData.status === "fulfilled" ? postedData.value.bills : [];
    const pendingApprovals =
      approvalsData.status === "fulfilled" ? (approvalsData.value as number) : 0;

    return { invoices, total, postedBills, pendingApprovals, error: null };
  } catch (err) {
    return {
      invoices: [],
      total: 0,
      postedBills: [],
      pendingApprovals: 0,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export default async function DashboardPage() {
  const { invoices, total, postedBills, pendingApprovals, error } = await getDashboardData();

  const today = new Date();
  const dateLabel = formatDateLabel(today);

  const postedToday = postedBills.filter((b) =>
    b.txn_date ? isToday(b.txn_date) : false
  ).length;

  // Invoices "in queue" = invoices in inbox that are not posted
  // (Simple heuristic: total inbox - posted total, floor at 0)
  const inQueueCount = Math.max(0, total);

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 1.5rem" }}>
      <Header dateLabel={dateLabel} />

      {/* ─── Nav links ───────────────────────────────────────────────── */}
      <NavLinks />

      {/* ─── Live Demo CTA ────────────────────────────────────────────── */}
      <div style={{ padding: "2rem 2rem 0" }}>
        <Link
          href="/run"
          style={{
            display: "block",
            padding: "2rem 2.5rem",
            border: "2px solid var(--oxblood)",
            textAlign: "center",
            textDecoration: "none",
            background: "transparent",
            transition: "background-color 0.15s ease",
            marginBottom: "0.5rem",
          }}
          className="run-cta-card"
        >
          <p
            className="tracking-eyebrow"
            style={{ color: "var(--ink-faint)", marginBottom: "0.5rem" }}
          >
            ▶ live demo
          </p>
          <h2
            style={{
              fontFamily: "var(--font-fraunces), Georgia, serif",
              fontWeight: 700,
              fontSize: "1.75rem",
              color: "var(--oxblood)",
              letterSpacing: "-0.01em",
              marginBottom: "0.625rem",
            }}
          >
            Watch a live automation run
          </h2>
          <p
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontStyle: "italic",
              color: "var(--ink-muted)",
              fontSize: "0.9rem",
            }}
          >
            Three invoices, processed end to end in under a minute.
          </p>
        </Link>
      </div>

      {/* ─── Stats row ────────────────────────────────────────────────── */}
      <section
        style={{
          display: "flex",
          gap: "3rem",
          padding: "2.5rem 2rem",
          flexWrap: "wrap",
        }}
      >
        <StatBlock
          label="In Queue"
          value={error ? "—" : inQueueCount}
          sublabel="awaiting processing"
        />
        <StatBlock
          label="Posted Today"
          value={error ? "—" : postedToday}
          sublabel="bills sent to QBO"
        />
        <StatBlock
          label="Total Posted"
          value={error ? "—" : postedBills.length}
          sublabel="via this pipeline"
        />
        <StatBlock
          label="Awaiting Approval"
          value={error ? "—" : pendingApprovals}
          sublabel="pending decision"
        />
      </section>

      <HairlineRule className="mx-8" />

      {/* ─── Inbox header ────────────────────────────────────────────── */}
      <section style={{ padding: "2rem 2rem 0" }}>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: "1rem",
            marginBottom: 6,
          }}
        >
          <h2
            style={{
              fontFamily: "var(--font-fraunces), Georgia, serif",
              fontWeight: 600,
              fontSize: "1.5rem",
              color: "var(--ink)",
              letterSpacing: "-0.01em",
            }}
          >
            Inbox
          </h2>

          {!error && (
            <p
              style={{
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontStyle: "italic",
                fontWeight: 300,
                fontSize: "0.875rem",
                color: "var(--ink-muted)",
              }}
            >
              {total} invoice{total !== 1 ? "s" : ""} awaiting review
            </p>
          )}
        </div>

        <HairlineRule />
      </section>

      {/* ─── Error state ─────────────────────────────────────────────── */}
      {error && (
        <div style={{ padding: "3rem 2rem" }}>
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

      {/* ─── Invoice list ─────────────────────────────────────────────── */}
      {!error && invoices.length === 0 && (
        <div style={{ padding: "3rem 2rem" }}>
          <p
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontStyle: "italic",
              color: "var(--ink-faint)",
              fontSize: "0.9rem",
            }}
          >
            No invoices found in the dataset.
          </p>
        </div>
      )}

      {!error && invoices.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(420px, 1fr))",
            gap: 0,
            padding: "0 2rem 2rem",
          }}
        >
          {invoices.map((invoice, i) => (
            <InvoiceCard key={invoice.filename} invoice={invoice} index={i} />
          ))}
        </div>
      )}

      {/* Bottom spacer */}
      <div style={{ height: 64 }} />
    </div>
  );
}
