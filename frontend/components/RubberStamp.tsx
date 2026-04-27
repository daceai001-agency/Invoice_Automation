"use client";

import { motion, AnimatePresence } from "motion/react";

interface RubberStampProps {
  text: string;
  rotation?: number;
  size?: "sm" | "md" | "lg";
  date?: string;
  /** Animated transition — when text changes, stamp fades and re-appears */
  animated?: boolean;
}

const sizeMap = {
  sm: {
    px: "8px 12px",
    fontSize: "0.6rem",
    outlineOffset: "2px",
    gap: "4px",
    dateFontSize: "0.5rem",
  },
  md: {
    px: "10px 18px",
    fontSize: "0.75rem",
    outlineOffset: "3px",
    gap: "5px",
    dateFontSize: "0.55rem",
  },
  lg: {
    px: "14px 26px",
    fontSize: "0.95rem",
    outlineOffset: "4px",
    gap: "6px",
    dateFontSize: "0.65rem",
  },
};

function StampInner({
  text,
  date,
  size,
}: {
  text: string;
  date?: string;
  size: "sm" | "md" | "lg";
}) {
  const s = sizeMap[size];

  return (
    <div
      className="stamp-box"
      style={{
        padding: s.px,
        fontSize: s.fontSize,
        outlineOffset: s.outlineOffset,
        gap: s.gap,
      }}
    >
      <span style={{ letterSpacing: "0.2em" }}>{text}</span>
      {date && (
        <span
          style={{
            fontSize: s.dateFontSize,
            letterSpacing: "0.12em",
            opacity: 0.7,
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontWeight: 400,
          }}
        >
          {date}
        </span>
      )}
    </div>
  );
}

export function RubberStamp({
  text,
  rotation = -3,
  size = "md",
  date,
  animated = false,
}: RubberStampProps) {
  const transform = `rotate(${rotation}deg)`;

  if (!animated) {
    return (
      <div style={{ display: "inline-block", transform }}>
        <StampInner text={text} date={date} size={size} />
      </div>
    );
  }

  return (
    <div style={{ display: "inline-block", transform }}>
      <AnimatePresence mode="wait">
        <motion.div
          key={text}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.25 }}
        >
          <StampInner text={text} date={date} size={size} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
