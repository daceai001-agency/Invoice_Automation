"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { RubberStamp } from "./RubberStamp";
import { getInvoiceImageUrl } from "@/lib/api";
import type { InvoiceListItem } from "@/lib/types";

interface InvoiceCardProps {
  invoice: InvoiceListItem;
  index: number;
}

export function InvoiceCard({ invoice, index }: InvoiceCardProps) {
  const { filename, ground_truth } = invoice;
  const imageUrl = getInvoiceImageUrl(filename);

  // Format date for display
  const dateDisplay = ground_truth.invoice_date
    ? new Date(ground_truth.invoice_date + "T00:00:00").toLocaleDateString(
        "en-US",
        { month: "short", day: "numeric", year: "numeric" }
      )
    : "—";

  // Format amount
  const amountDisplay = ground_truth.total_amount
    ? parseFloat(ground_truth.total_amount).toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
      })
    : "—";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3, ease: "easeOut" }}
    >
      <Link
        href={`/invoice/${encodeURIComponent(filename)}`}
        style={{ textDecoration: "none", display: "block" }}
      >
        <div
          className="group"
          style={{
            display: "flex",
            gap: "1.25rem",
            padding: "1.25rem 0",
            borderBottom: "1px solid var(--rule)",
            backgroundColor: "transparent",
            transition: "background-color 0.12s ease",
            cursor: "pointer",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLDivElement).style.backgroundColor =
              "var(--paper-deep)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLDivElement).style.backgroundColor =
              "transparent";
          }}
        >
          {/* Thumbnail — postage frame */}
          <div
            className="postage-frame"
            style={{
              flexShrink: 0,
              width: 80,
              height: 104,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt={`Invoice ${filename}`}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
              }}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          </div>

          {/* Right content */}
          <div
            style={{
              flex: 1,
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              position: "relative",
            }}
          >
            {/* Stamp top-right */}
            <div
              style={{
                position: "absolute",
                top: 0,
                right: 0,
              }}
            >
              <RubberStamp text="RECEIVED" rotation={-3} size="sm" />
            </div>

            {/* Filename */}
            <p
              style={{
                fontFamily: "Courier New, Courier, monospace",
                fontSize: "0.65rem",
                color: "var(--ink-faint)",
                letterSpacing: "0.02em",
                marginBottom: 4,
              }}
            >
              {filename}
            </p>

            {/* Vendor name */}
            <p
              style={{
                fontFamily: "var(--font-fraunces), Georgia, serif",
                fontWeight: 600,
                fontSize: "1.05rem",
                color: "var(--ink)",
                letterSpacing: "-0.01em",
                lineHeight: 1.2,
                marginBottom: 10,
                paddingRight: "5rem", // avoid stamp overlap
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {ground_truth.vendor_name}
            </p>

            {/* Mini fields row */}
            <div
              style={{
                display: "flex",
                gap: "1.5rem",
                flexWrap: "wrap",
              }}
            >
              <MiniField label="Invoice #" value={ground_truth.invoice_number} />
              <MiniField label="Date" value={dateDisplay} />
              <MiniField label="Total" value={amountDisplay} isNum />
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

function MiniField({
  label,
  value,
  isNum = false,
}: {
  label: string;
  value: string;
  isNum?: boolean;
}) {
  return (
    <div>
      <p
        style={{
          fontFamily: "var(--font-source-serif), Georgia, serif",
          fontSize: "0.58rem",
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: "var(--ink-faint)",
          fontWeight: 400,
          marginBottom: 2,
        }}
      >
        {label}
      </p>
      <p
        className={isNum ? "tabular" : ""}
        style={{
          fontFamily: "var(--font-source-serif), Georgia, serif",
          fontSize: "0.82rem",
          color: "var(--ink-muted)",
          fontWeight: 400,
        }}
      >
        {value || "—"}
      </p>
    </div>
  );
}
