import React from "react";

export function Checkbox({ label, checked = false }) {
  const [on, setOn] = React.useState(checked);
  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontFamily: "var(--font-body)", fontSize: "14px", color: "var(--text-primary)", cursor: "pointer" }} onClick={() => setOn(!on)}>
      <span style={{
        width: "18px", height: "18px", borderRadius: "6px",
        border: on ? "none" : "1.5px solid var(--border-default)",
        background: on ? "var(--tagv-gradient-primary)" : "transparent",
        display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: "12px",
      }}>{on ? "✓" : ""}</span>
      {label}
    </label>
  );
}
