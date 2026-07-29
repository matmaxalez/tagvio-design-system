import React from "react";

export function Tooltip({ children, label }) {
  const [show, setShow] = React.useState(false);
  return (
    <span style={{ position: "relative", display: "inline-block" }} onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
      {children}
      {show && (
        <span style={{
          position: "absolute", bottom: "calc(100% + 8px)", left: "50%", transform: "translateX(-50%)",
          background: "var(--tagv-navy-900)", color: "#fff", fontFamily: "var(--font-body)", fontSize: "12px",
          padding: "6px 10px", borderRadius: "var(--radius-sm)", whiteSpace: "nowrap", boxShadow: "var(--shadow-md)",
        }}>{label}</span>
      )}
    </span>
  );
}
