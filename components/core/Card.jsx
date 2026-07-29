import React from "react";

export function Card({ children, padding = "24px", hover = false, style = {} }) {
  return (
    <div
      style={{
        background: "var(--surface-card)",
        border: "1px solid var(--border-subtle)",
        borderRadius: "var(--radius-xl)",
        padding,
        boxShadow: "var(--shadow-sm)",
        transition: "box-shadow var(--duration-base) var(--ease-standard), transform var(--duration-base) var(--ease-standard)",
        ...style,
      }}
      onMouseEnter={(e) => { if (hover) { e.currentTarget.style.boxShadow = "var(--shadow-lg)"; e.currentTarget.style.transform = "translateY(-2px)"; } }}
      onMouseLeave={(e) => { if (hover) { e.currentTarget.style.boxShadow = "var(--shadow-sm)"; e.currentTarget.style.transform = "translateY(0)"; } }}
    >
      {children}
    </div>
  );
}

export function StatCard({ label, value, delta, positive = true }) {
  return (
    <Card padding="20px" style={{ minWidth: "160px" }}>
      <div style={{ fontFamily: "var(--font-body)", fontSize: "13px", color: "var(--text-secondary)", marginBottom: "8px" }}>{label}</div>
      <div style={{ fontFamily: "var(--font-display)", fontSize: "26px", fontWeight: 700, color: "var(--text-primary)" }}>{value}</div>
      {delta && (
        <div style={{ fontFamily: "var(--font-body)", fontSize: "12px", fontWeight: 600, color: positive ? "#16A34A" : "#EF4444", marginTop: "4px" }}>
          {positive ? "↑" : "↓"} {delta}
        </div>
      )}
    </Card>
  );
}
