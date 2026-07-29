import React from "react";

const sizeMap = {
  sm: { padding: "8px 16px", fontSize: "13px" },
  md: { padding: "12px 22px", fontSize: "14px" },
  lg: { padding: "15px 28px", fontSize: "16px" },
};

export function Button({
  children,
  variant = "primary",
  size = "md",
  disabled = false,
  icon = null,
  onClick,
}) {
  const base = {
    fontFamily: "var(--font-body)",
    fontWeight: 600,
    border: "none",
    borderRadius: "var(--radius-pill)",
    cursor: disabled ? "not-allowed" : "pointer",
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    transition: "transform var(--duration-fast) var(--ease-standard), box-shadow var(--duration-fast) var(--ease-standard), opacity var(--duration-fast) var(--ease-standard)",
    opacity: disabled ? 0.5 : 1,
    ...sizeMap[size],
  };

  const variants = {
    primary: {
      background: "var(--tagv-gradient-warm)",
      color: "#fff",
      boxShadow: "var(--shadow-md)",
    },
    secondary: {
      background: "var(--surface-sunken)",
      color: "var(--text-primary)",
    },
    ghost: {
      background: "transparent",
      color: "var(--text-primary)",
    },
    outline: {
      background: "transparent",
      color: "var(--text-primary)",
      border: "1px solid var(--border-default)",
    },
  };

  return (
    <button
      style={{ ...base, ...variants[variant] }}
      disabled={disabled}
      onClick={onClick}
      onMouseEnter={(e) => { if (!disabled) e.currentTarget.style.transform = "translateY(-1px)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; }}
    >
      {icon}
      {children}
    </button>
  );
}
