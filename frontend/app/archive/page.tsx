import Link from "next/link";
import { HairlineRule } from "@/components/HairlineRule";
import { DoubleRule } from "@/components/DoubleRule";
import { VendorCard } from "./ArchiveClient";
import type { ArchiveTree } from "@/lib/types";

// ─── Server-side data fetch ───────────────────────────────────────────────────

const BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001/api";

async function getArchiveData(): Promise<{
  tree: ArchiveTree;
  error: string | null;
}> {
  try {
    const res = await fetch(`${BASE}/archive`, { cache: "no-store" });
    if (!res.ok) throw new Error(`API ${res.status}`);
    const data = await res.json();
    // Backend returns { tree: { ... } } or directly the tree
    const tree: ArchiveTree = data.tree ?? data;
    return { tree, error: null };
  } catch (err) {
    return {
      tree: {},
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function countTotals(tree: ArchiveTree): {
  invoices: number;
  vendors: Set<string>;
} {
  let invoices = 0;
  const vendors = new Set<string>();
  for (const year of Object.values(tree)) {
    for (const month of Object.values(year)) {
      for (const [vendor, files] of Object.entries(month)) {
        vendors.add(vendor);
        invoices += files.length;
      }
    }
  }
  return { invoices, vendors };
}

function formatMonth(m: string): string {
  const months = [
    "",
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const n = parseInt(m, 10);
  return isNaN(n) ? m : (months[n] ?? m);
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function ArchivePage() {
  const { tree, error } = await getArchiveData();

  const { invoices, vendors } = countTotals(tree);
  const years = Object.keys(tree).sort((a, b) => Number(b) - Number(a));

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
          Archive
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
          Stage 04 · Filing Cabinet · {today}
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
          Archive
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
            {invoices} invoice{invoices !== 1 ? "s" : ""} on file across{" "}
            {vendors.size} vendor{vendors.size !== 1 ? "s" : ""}
          </p>
        )}
      </div>

      <DoubleRule className="mx-2 mt-6 mb-8" />

      {/* Error state */}
      {error && (
        <div
          style={{
            padding: "3rem 0.5rem",
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontStyle: "italic",
            color: "var(--ink-faint)",
            fontSize: "0.9rem",
          }}
        >
          Could not reach the backend. Start the API server and refresh.
          <br />
          <span
            style={{
              fontFamily: "Courier New, monospace",
              fontSize: "0.75rem",
            }}
          >
            {error}
          </span>
        </div>
      )}

      {/* Empty state */}
      {!error && years.length === 0 && (
        <div style={{ padding: "3rem 0.5rem" }}>
          <p
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontStyle: "italic",
              color: "var(--ink-faint)",
              fontSize: "0.9rem",
            }}
          >
            The filing cabinet is empty. Process some invoices to populate it.
          </p>
        </div>
      )}

      {/* Archive tree */}
      {!error && years.length > 0 && (
        <div style={{ padding: "0 0.5rem 3rem" }}>
          {years.map((year) => {
            const months = Object.keys(tree[year]).sort(
              (a, b) => Number(b) - Number(a)
            );

            return (
              <div key={year} style={{ marginBottom: "3rem" }}>
                {/* Year header */}
                <h2
                  style={{
                    fontFamily: "var(--font-fraunces), Georgia, serif",
                    fontWeight: 700,
                    fontSize: "clamp(1.5rem, 3vw, 2.25rem)",
                    color: "var(--ink)",
                    letterSpacing: "-0.015em",
                    marginBottom: 4,
                  }}
                >
                  {year}
                </h2>
                <HairlineRule />

                {/* Months */}
                {months.map((month) => {
                  const vendorMap = tree[year][month];
                  const vendorNames = Object.keys(vendorMap).sort();

                  return (
                    <div
                      key={month}
                      style={{ marginTop: "1.75rem", marginLeft: "1.5rem" }}
                    >
                      <h3
                        style={{
                          fontFamily: "var(--font-fraunces), Georgia, serif",
                          fontWeight: 600,
                          fontSize: "1.1rem",
                          color: "var(--ink-muted)",
                          letterSpacing: "-0.01em",
                          marginBottom: "1rem",
                        }}
                      >
                        {formatMonth(month)}
                      </h3>

                      {/* Vendor cards — client component for hover */}
                      <div style={{ marginLeft: "1rem" }}>
                        {vendorNames.map((vendor) => (
                          <VendorCard
                            key={vendor}
                            vendor={vendor}
                            files={vendorMap[vendor]}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
