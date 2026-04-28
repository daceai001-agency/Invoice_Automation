"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { motion } from "motion/react";

export type LaneStatus = "pending" | "active" | "complete";

interface PipelineLaneProps {
  number: string; // "01" through "06"
  title: string; // "RECEIVED" etc
  icon: ReactNode; // lucide icon
  status: LaneStatus;
  children: ReactNode; // stage-specific content
}

const BG: Record<LaneStatus, string> = {
  pending: "rgba(212,204,184,0.12)",
  active: "rgba(122,42,42,0.06)",
  complete: "rgba(239,232,218,0.9)",
};

const BORDER_LEFT: Record<LaneStatus, string> = {
  pending: "3px solid transparent",
  active: "3px solid var(--oxblood)",
  complete: "3px solid var(--rule)",
};

export function PipelineLane({
  number,
  title,
  icon,
  status,
  children,
}: PipelineLaneProps) {
  const ref = useRef<HTMLDivElement>(null);

  // Scroll into view when lane becomes active
  useEffect(() => {
    if (status === "active" && ref.current) {
      ref.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [status]);

  return (
    <motion.div
      ref={ref}
      animate={{
        backgroundColor: BG[status],
        opacity: status === "pending" ? 0.38 : 1,
      }}
      transition={{ duration: 0.4 }}
      style={{
        borderLeft: BORDER_LEFT[status],
        borderBottom: "1px solid var(--rule)",
        padding: "1.25rem 1.5rem",
        position: "relative",
        boxShadow:
          status === "active"
            ? "0 0 0 1px rgba(122,42,42,0.08), 0 2px 12px rgba(122,42,42,0.06)"
            : "none",
      }}
    >
      {/* Stage header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
          marginBottom: "0.875rem",
        }}
      >
        <span
          style={{
            color: status === "active" ? "var(--oxblood)" : "var(--ink-faint)",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
          }}
        >
          {icon}
        </span>

        <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem" }}>
          <span
            style={{
              fontFamily: "var(--font-fraunces), Georgia, serif",
              fontWeight: 700,
              fontSize: "0.6rem",
              letterSpacing: "0.18em",
              color: "var(--ink-faint)",
              textTransform: "uppercase",
            }}
          >
            Stage {number}
          </span>
          <span
            style={{
              fontFamily: "var(--font-fraunces), Georgia, serif",
              fontWeight: 700,
              fontSize: "0.75rem",
              letterSpacing: "0.12em",
              color:
                status === "active" ? "var(--oxblood)" : "var(--ink-muted)",
              textTransform: "uppercase",
            }}
          >
            · {title}
          </span>

          {status === "active" && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 1.4, repeat: Infinity }}
              style={{
                fontSize: "0.55rem",
                letterSpacing: "0.14em",
                color: "var(--oxblood)",
                textTransform: "uppercase",
                fontFamily: "var(--font-source-serif), Georgia, serif",
              }}
            >
              active
            </motion.span>
          )}
          {status === "complete" && (
            <span
              style={{
                fontSize: "0.55rem",
                letterSpacing: "0.14em",
                color: "var(--ink-faint)",
                textTransform: "uppercase",
                fontFamily: "var(--font-source-serif), Georgia, serif",
              }}
            >
              ✓ done
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div style={{ paddingLeft: "2rem" }}>{children}</div>
    </motion.div>
  );
}
