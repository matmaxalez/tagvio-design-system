import React from "react";

export function Input({ label, placeholder, icon, type = "text", disabled = false }) {
  return (
    <label style={{ fontFamily: "var(--font-body)", display: "flex", flexDirection: "column", gap: "6px" }}>
      {label && <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>{label}</span>}
      <div style={{ display: "flex", alignItems: "center", gap: "8px", background: disabled ? "var(--surface-sunken)" : "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)", padding: "10px 14px" }}>
        {icon}
        <input
          type={type}
          placeholder={placeholder}
          disabled={disabled}
          style={{ border: "none", outline: "none", background: "transparent", fontFamily: "var(--font-body)", fontSize: "14px", color: "var(--text-primary)", width: "100%" }}
        />
      </div>
    </label>
  );
}
