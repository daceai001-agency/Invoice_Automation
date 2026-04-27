"use client";

import { useState, useRef } from "react";
import { Pencil, Check } from "lucide-react";
import { HairlineRule } from "./HairlineRule";

interface FieldRowProps {
  label: string;
  value: string;
  isNum?: boolean;
  confidence?: number;
  editable?: boolean;
  onChange?: (newValue: string) => void;
}

export function FieldRow({
  label,
  value,
  isNum = false,
  confidence,
  editable = false,
  onChange,
}: FieldRowProps) {
  const [editing, setEditing] = useState(false);
  const [localValue, setLocalValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  const handlePencilClick = () => {
    setEditing(true);
    setLocalValue(value);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleCommit = () => {
    setEditing(false);
    onChange?.(localValue);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handleCommit();
    if (e.key === "Escape") {
      setEditing(false);
      setLocalValue(value);
    }
  };

  const displayValue = editing ? localValue : value;

  return (
    <div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 2fr",
          gap: "1rem",
          alignItems: "start",
          padding: "0.75rem 0",
        }}
      >
        {/* Label column */}
        <p
          style={{
            fontFamily: "var(--font-source-serif), Georgia, serif",
            fontSize: "0.6rem",
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "var(--ink-faint)",
            fontWeight: 400,
            paddingTop: 2,
          }}
        >
          {label}
        </p>

        {/* Value column */}
        <div>
          <div
            className="field-row-value"
            style={{ display: "flex", alignItems: "center", gap: 8 }}
          >
            {editing ? (
              <>
                <input
                  ref={inputRef}
                  className="editable-input"
                  value={localValue}
                  onChange={(e) => setLocalValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onBlur={handleCommit}
                />
                <button
                  onClick={handleCommit}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: 0,
                    color: "var(--oxblood)",
                    flexShrink: 0,
                  }}
                  aria-label="Confirm edit"
                >
                  <Check size={13} />
                </button>
              </>
            ) : (
              <>
                <span
                  className={isNum ? "tabular" : ""}
                  style={{
                    fontFamily: "var(--font-source-serif), Georgia, serif",
                    fontSize: "1rem",
                    color: value ? "var(--ink)" : "var(--ink-faint)",
                    fontWeight: 400,
                    letterSpacing: isNum ? "0.01em" : undefined,
                  }}
                >
                  {displayValue || "—"}
                </span>

                {editable && (
                  <button
                    className="pencil-btn"
                    onClick={handlePencilClick}
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      padding: "2px",
                      color: "var(--ink-faint)",
                      opacity: 0,
                      transition: "opacity 0.15s ease",
                      flexShrink: 0,
                    }}
                    aria-label={`Edit ${label}`}
                  >
                    <Pencil size={12} />
                  </button>
                )}
              </>
            )}
          </div>

          {confidence !== undefined && (
            <p
              style={{
                fontFamily: "var(--font-source-serif), Georgia, serif",
                fontSize: "0.6rem",
                color: "var(--ink-faint)",
                fontStyle: "italic",
                marginTop: 3,
              }}
            >
              {Math.round(confidence * 100)}% confidence
            </p>
          )}
        </div>
      </div>

      <HairlineRule />

      <style>{`
        .field-row-value:hover .pencil-btn {
          opacity: 1 !important;
        }
      `}</style>
    </div>
  );
}
