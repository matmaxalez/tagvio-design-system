import React from "react";

export function Select({ label, options = [], value }) {
  return (
    <label style={{ fontFamily: "var(--font-body)", display: "flex", flexDirection: "column", gap: "6px" }}>
      {label && <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>{label}</span>}
      <select
        defaultValue={value}
        style={{ border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)", padding: "10px 14px", fontFamily: "var(--font-body)", fontSize: "14px", color: "var(--text-primary)", background: "var(--surface-card)" }}
      >
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}
