import React from "react";

export function Dialog({ title, children, onClose }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(11,16,32,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}>
      <div style={{
        background: "var(--surface-card)", borderRadius: "var(--radius-2xl)", padding: "28px",
        width: "380px", boxShadow: "var(--shadow-lg)", fontFamily: "var(--font-body)",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "18px", color: "var(--text-primary)" }}>{title}</div>
          <span onClick={onClose} style={{ cursor: "pointer", color: "var(--text-secondary)" }}>✕</span>
        </div>
        <div style={{ color: "var(--text-secondary)", fontSize: "14px" }}>{children}</div>
      </div>
    </div>
  );
}
