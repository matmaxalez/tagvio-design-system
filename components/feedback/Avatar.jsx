import React from "react";

export function Avatar({ initials, size = 36, src }) {
  return src ? (
    <img src={src} width={size} height={size} style={{ borderRadius: "50%", objectFit: "cover" }} />
  ) : (
    <div style={{
      width: size, height: size, borderRadius: "50%", background: "var(--tagv-gradient-primary)",
      color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "var(--font-body)", fontWeight: 700, fontSize: size * 0.4,
    }}>{initials}</div>
  );
}
