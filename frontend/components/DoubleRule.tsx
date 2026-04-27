export function DoubleRule({ className = "" }: { className?: string }) {
  return (
    <div className={className}>
      <div style={{ borderTop: "1px solid var(--rule)" }} />
      <div style={{ height: 4 }} />
      <div style={{ borderTop: "1px solid var(--rule)" }} />
    </div>
  );
}
