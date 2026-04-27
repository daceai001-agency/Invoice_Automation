export function HairlineRule({ className = "" }: { className?: string }) {
  return (
    <hr
      className={className}
      style={{
        border: "none",
        borderTop: "1px solid var(--rule)",
        margin: 0,
      }}
    />
  );
}
