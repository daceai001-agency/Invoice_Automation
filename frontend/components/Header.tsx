import { DoubleRule } from "./DoubleRule";

interface HeaderProps {
  /** Today's date string, e.g. "APRIL 27 2026" */
  dateLabel?: string;
}

export function Header({ dateLabel }: HeaderProps) {
  const issueLabel = dateLabel
    ? `VOLUME I · ISSUE 4 · ${dateLabel.toUpperCase()}`
    : "VOLUME I · ISSUE 4";

  return (
    <header>
      {/* Top hairline */}
      <div style={{ borderTop: "1px solid var(--rule)", marginBottom: 24 }} />

      <div className="relative flex items-start justify-between px-8 pb-6">
        {/* Left: DACE publisher's mark */}
        <div
          className="hidden sm:flex flex-col items-start justify-start w-48 pt-1"
          style={{ gap: "2px" }}
        >
          <span
            style={{
              fontFamily: "var(--font-fraunces), Georgia, serif",
              fontWeight: 700,
              fontSize: "0.75rem",
              color: "var(--oxblood)",
              letterSpacing: "0.15em",
            }}
          >
            D · A · C · E
          </span>
          <span
            className="tracking-eyebrow"
            style={{
              color: "var(--ink-faint)",
              fontSize: "0.5rem",
            }}
          >
            Finance Automation
          </span>
        </div>

        {/* Center: masthead */}
        <div className="flex-1 text-center">
          <p
            className="tracking-eyebrow"
            style={{
              color: "var(--ink-faint)",
              marginBottom: 8,
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontWeight: 400,
            }}
          >
            Invoice Automation System
          </p>

          <h1
            style={{
              fontFamily: "var(--font-fraunces), Georgia, serif",
              fontWeight: 700,
              fontSize: "clamp(2.5rem, 6vw, 4.5rem)",
              lineHeight: 1.05,
              color: "var(--ink)",
              letterSpacing: "-0.02em",
              fontStyle: "italic",
              marginBottom: 10,
            }}
          >
            The Ledger
          </h1>

          <p
            style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontStyle: "italic",
              fontWeight: 300,
              fontSize: "1rem",
              color: "var(--ink-muted)",
              letterSpacing: "0.01em",
            }}
          >
            Vendor invoices, automatically processed and posted.
          </p>
        </div>

        {/* Right: issue label */}
        <div
          className="hidden sm:flex items-start justify-end w-48 pt-1"
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.6rem",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "var(--ink-faint)",
            textAlign: "right",
            lineHeight: 1.6,
          }}
        >
          {issueLabel}
        </div>
      </div>

      <DoubleRule className="mx-8" />
    </header>
  );
}
