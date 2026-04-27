interface StatBlockProps {
  label: string;
  value: string | number;
  sublabel?: string;
}

export function StatBlock({ label, value, sublabel }: StatBlockProps) {
  return (
    <div
      style={{
        borderLeft: "2px solid var(--ink)",
        paddingLeft: "1.25rem",
        paddingRight: "1rem",
      }}
    >
      {/* Label */}
      <p
        style={{
          fontFamily: "var(--font-source-serif), Georgia, serif",
          fontSize: "0.62rem",
          letterSpacing: "0.18em",
          textTransform: "uppercase",
          color: "var(--ink-faint)",
          fontWeight: 400,
          marginBottom: 4,
        }}
      >
        {label}
      </p>

      {/* Value */}
      <p
        className="tabular"
        style={{
          fontFamily: "var(--font-fraunces), Georgia, serif",
          fontWeight: 700,
          fontSize: "clamp(2rem, 4vw, 3.25rem)",
          lineHeight: 1,
          color: "var(--oxblood)",
          letterSpacing: "-0.02em",
        }}
      >
        {value}
      </p>

      {/* Optional sublabel */}
      {sublabel && (
        <p
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontStyle: "italic",
            fontWeight: 300,
            fontSize: "0.75rem",
            color: "var(--ink-muted)",
            marginTop: 4,
          }}
        >
          {sublabel}
        </p>
      )}
    </div>
  );
}
