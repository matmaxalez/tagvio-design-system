import React from "react";

export function Badge({ children, tone = "neutral" }) {
  const tones = {
    neutral: { background: "var(--surface-sunken)", color: "var(--text-secondary)" },
    ai: { background: "linear-gradient(135deg, rgba(56,130,246,0.12), rgba(236,72,153,0.12))", color: "var(--tagv-violet-deep)" },
    success: { background: "#DCFCE7", color: "#15803D" },
    warning: { background: "#FEF3C7", color: "#B45309" },
    danger: { background: "#FEE2E2", color: "#B91C1C" },
  };
  return (
    <span
      style={{
        fontFamily: "var(--font-body)",
        fontSize: "12px",
        fontWeight: 600,
        padding: "4px 12px",
        borderRadius: "var(--radius-pill)",
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        ...tones[tone],
      }}
    >
      {children}
    </span>
  );
}

export function Tag({ children, onRemove }) {
  return (
    <span
      style={{
        fontFamily: "var(--font-body)",
        fontSize: "13px",
        fontWeight: 500,
        color: "var(--text-primary)",
        background: "var(--surface-sunken)",
        border: "1px solid var(--border-subtle)",
        padding: "5px 10px",
        borderRadius: "var(--radius-md)",
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
      }}
    >
      {children}
      {onRemove && (
        <span onClick={onRemove} style={{ cursor: "pointer", opacity: 0.5, fontSize: "11px" }}>✕</span>
      )}
    </span>
  );
}
