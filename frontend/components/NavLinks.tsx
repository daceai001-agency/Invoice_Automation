"use client";

import Link from "next/link";

const NAV_ITEMS = [
  { label: "The Ledger", href: "/" },
  { label: "Archive", href: "/archive" },
  { label: "Approvals", href: "/approvals/sent" },
  { label: "Payments", href: "/payments" },
];

export function NavLinks() {
  return (
    <nav
      style={{
        display: "flex",
        gap: "0.5rem",
        alignItems: "center",
        justifyContent: "center",
        padding: "0.625rem 0 1rem",
      }}
    >
      {NAV_ITEMS.map(({ label, href }, i) => (
        <span
          key={href}
          style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}
        >
          <Link
            href={href}
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontSize: "0.6rem",
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "var(--ink-muted)",
              textDecoration: "none",
              transition: "color 0.1s ease",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLAnchorElement).style.color =
                "var(--oxblood)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLAnchorElement).style.color =
                "var(--ink-muted)";
            }}
          >
            {label}
          </Link>
          {i < NAV_ITEMS.length - 1 && (
            <span
              style={{
                color: "var(--rule)",
                fontSize: "0.6rem",
                fontFamily: "var(--font-source-serif), Georgia, serif",
              }}
            >
              ·
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}
