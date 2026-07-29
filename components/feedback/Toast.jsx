import React from "react";

export function Toast({ message, tone = "success" }) {
  const icon = { success: "✓", danger: "✕", info: "ℹ" }[tone];
  const color = { success: "#16A34A", danger: "#EF4444", info: "var(--tagv-electric-blue)" }[tone];
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: "10px", background: "var(--surface-card)",
      border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-lg)", padding: "12px 16px",
      boxShadow: "var(--shadow-lg)", fontFamily: "var(--font-body)", fontSize: "13px", color: "var(--text-primary)",
    }}>
      <span style={{ color, fontWeight: 700 }}>{icon}</span>
      {message}
    </div>
  );
}
