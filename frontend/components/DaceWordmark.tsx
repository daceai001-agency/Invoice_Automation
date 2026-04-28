export function DaceWordmark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const sizeClass = { sm: "text-xl", md: "text-3xl", lg: "text-5xl" }[size];
  return (
    <div className="text-center">
      <h1
        className={sizeClass}
        style={{
          fontFamily: "var(--font-fraunces), Georgia, serif",
          fontWeight: 700,
          color: "var(--oxblood)",
          letterSpacing: "0.15em",
          margin: 0,
        }}
      >
        D · A · C · E
      </h1>
      <p
        className="tracking-eyebrow"
        style={{
          marginTop: "0.5rem",
          color: "var(--ink-faint)",
          fontFamily: "var(--font-source-serif), Georgia, serif",
          fontSize: "0.6rem",
        }}
      >
        Design · Automate · Create · Elevate
      </p>
    </div>
  );
}
