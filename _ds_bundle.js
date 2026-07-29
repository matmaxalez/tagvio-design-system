/* @ds-bundle: {"format":4,"namespace":"TagvIoDesignSystem_c6c888","components":[{"name":"Badge","sourcePath":"components/core/Badge.jsx"},{"name":"Tag","sourcePath":"components/core/Badge.jsx"},{"name":"Button","sourcePath":"components/core/Button.jsx"},{"name":"Card","sourcePath":"components/core/Card.jsx"},{"name":"StatCard","sourcePath":"components/core/Card.jsx"},{"name":"Avatar","sourcePath":"components/feedback/Avatar.jsx"},{"name":"Dialog","sourcePath":"components/feedback/Dialog.jsx"},{"name":"Toast","sourcePath":"components/feedback/Toast.jsx"},{"name":"Tooltip","sourcePath":"components/feedback/Tooltip.jsx"},{"name":"Checkbox","sourcePath":"components/forms/Checkbox.jsx"},{"name":"Input","sourcePath":"components/forms/Input.jsx"},{"name":"Select","sourcePath":"components/forms/Select.jsx"},{"name":"Switch","sourcePath":"components/forms/Switch.jsx"},{"name":"Tabs","sourcePath":"components/navigation/Tabs.jsx"}],"sourceHashes":{"components/core/Badge.jsx":"3d7d4676d5ab","components/core/Button.jsx":"b86fbcc1c172","components/core/Card.jsx":"21a682cab90c","components/feedback/Avatar.jsx":"fd4b5ca1a7f5","components/feedback/Dialog.jsx":"afbecd1e88b3","components/feedback/Toast.jsx":"cd9040e095cc","components/feedback/Tooltip.jsx":"7f0cffca61cf","components/forms/Checkbox.jsx":"a1690604ce14","components/forms/Input.jsx":"9af91383a07a","components/forms/Select.jsx":"08d07b7488ab","components/forms/Switch.jsx":"abf22b0aec58","components/navigation/Tabs.jsx":"98d3a0f4eef1"},"inlinedExternals":[],"unexposedExports":[]} */

(() => {

const __ds_ns = (window.TagvIoDesignSystem_c6c888 = window.TagvIoDesignSystem_c6c888 || {});

const __ds_scope = {};

(__ds_ns.__errors = __ds_ns.__errors || []);

// components/core/Badge.jsx
try { (() => {
function Badge({
  children,
  tone = "neutral"
}) {
  const tones = {
    neutral: {
      background: "var(--surface-sunken)",
      color: "var(--text-secondary)"
    },
    ai: {
      background: "linear-gradient(135deg, rgba(56,130,246,0.12), rgba(236,72,153,0.12))",
      color: "var(--tagv-violet-deep)"
    },
    success: {
      background: "#DCFCE7",
      color: "#15803D"
    },
    warning: {
      background: "#FEF3C7",
      color: "#B45309"
    },
    danger: {
      background: "#FEE2E2",
      color: "#B91C1C"
    }
  };
  return /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: "var(--font-body)",
      fontSize: "12px",
      fontWeight: 600,
      padding: "4px 12px",
      borderRadius: "var(--radius-pill)",
      display: "inline-flex",
      alignItems: "center",
      gap: "6px",
      ...tones[tone]
    }
  }, children);
}
function Tag({
  children,
  onRemove
}) {
  return /*#__PURE__*/React.createElement("span", {
    style: {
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
      gap: "6px"
    }
  }, children, onRemove && /*#__PURE__*/React.createElement("span", {
    onClick: onRemove,
    style: {
      cursor: "pointer",
      opacity: 0.5,
      fontSize: "11px"
    }
  }, "\u2715"));
}
Object.assign(__ds_scope, { Badge, Tag });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Badge.jsx", error: String((e && e.message) || e) }); }

// components/core/Button.jsx
try { (() => {
const sizeMap = {
  sm: {
    padding: "8px 16px",
    fontSize: "13px"
  },
  md: {
    padding: "12px 22px",
    fontSize: "14px"
  },
  lg: {
    padding: "15px 28px",
    fontSize: "16px"
  }
};
function Button({
  children,
  variant = "primary",
  size = "md",
  disabled = false,
  icon = null,
  onClick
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
    ...sizeMap[size]
  };
  const variants = {
    primary: {
      background: "var(--tagv-gradient-warm)",
      color: "#fff",
      boxShadow: "var(--shadow-md)"
    },
    secondary: {
      background: "var(--surface-sunken)",
      color: "var(--text-primary)"
    },
    ghost: {
      background: "transparent",
      color: "var(--text-primary)"
    },
    outline: {
      background: "transparent",
      color: "var(--text-primary)",
      border: "1px solid var(--border-default)"
    }
  };
  return /*#__PURE__*/React.createElement("button", {
    style: {
      ...base,
      ...variants[variant]
    },
    disabled: disabled,
    onClick: onClick,
    onMouseEnter: e => {
      if (!disabled) e.currentTarget.style.transform = "translateY(-1px)";
    },
    onMouseLeave: e => {
      e.currentTarget.style.transform = "translateY(0)";
    }
  }, icon, children);
}
Object.assign(__ds_scope, { Button });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Button.jsx", error: String((e && e.message) || e) }); }

// components/core/Card.jsx
try { (() => {
function Card({
  children,
  padding = "24px",
  hover = false,
  style = {}
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      background: "var(--surface-card)",
      border: "1px solid var(--border-subtle)",
      borderRadius: "var(--radius-xl)",
      padding,
      boxShadow: "var(--shadow-sm)",
      transition: "box-shadow var(--duration-base) var(--ease-standard), transform var(--duration-base) var(--ease-standard)",
      ...style
    },
    onMouseEnter: e => {
      if (hover) {
        e.currentTarget.style.boxShadow = "var(--shadow-lg)";
        e.currentTarget.style.transform = "translateY(-2px)";
      }
    },
    onMouseLeave: e => {
      if (hover) {
        e.currentTarget.style.boxShadow = "var(--shadow-sm)";
        e.currentTarget.style.transform = "translateY(0)";
      }
    }
  }, children);
}
function StatCard({
  label,
  value,
  delta,
  positive = true
}) {
  return /*#__PURE__*/React.createElement(Card, {
    padding: "20px",
    style: {
      minWidth: "160px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "var(--font-body)",
      fontSize: "13px",
      color: "var(--text-secondary)",
      marginBottom: "8px"
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "var(--font-display)",
      fontSize: "26px",
      fontWeight: 700,
      color: "var(--text-primary)"
    }
  }, value), delta && /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "var(--font-body)",
      fontSize: "12px",
      fontWeight: 600,
      color: positive ? "#16A34A" : "#EF4444",
      marginTop: "4px"
    }
  }, positive ? "↑" : "↓", " ", delta));
}
Object.assign(__ds_scope, { Card, StatCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Card.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Avatar.jsx
try { (() => {
function Avatar({
  initials,
  size = 36,
  src
}) {
  return src ? /*#__PURE__*/React.createElement("img", {
    src: src,
    width: size,
    height: size,
    style: {
      borderRadius: "50%",
      objectFit: "cover"
    }
  }) : /*#__PURE__*/React.createElement("div", {
    style: {
      width: size,
      height: size,
      borderRadius: "50%",
      background: "var(--tagv-gradient-primary)",
      color: "#fff",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "var(--font-body)",
      fontWeight: 700,
      fontSize: size * 0.4
    }
  }, initials);
}
Object.assign(__ds_scope, { Avatar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Avatar.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Dialog.jsx
try { (() => {
function Dialog({
  title,
  children,
  onClose
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      inset: 0,
      background: "rgba(11,16,32,0.5)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 50
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: "var(--surface-card)",
      borderRadius: "var(--radius-2xl)",
      padding: "28px",
      width: "380px",
      boxShadow: "var(--shadow-lg)",
      fontFamily: "var(--font-body)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: "12px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "var(--font-display)",
      fontWeight: 700,
      fontSize: "18px",
      color: "var(--text-primary)"
    }
  }, title), /*#__PURE__*/React.createElement("span", {
    onClick: onClose,
    style: {
      cursor: "pointer",
      color: "var(--text-secondary)"
    }
  }, "\u2715")), /*#__PURE__*/React.createElement("div", {
    style: {
      color: "var(--text-secondary)",
      fontSize: "14px"
    }
  }, children)));
}
Object.assign(__ds_scope, { Dialog });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Dialog.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Toast.jsx
try { (() => {
function Toast({
  message,
  tone = "success"
}) {
  const icon = {
    success: "✓",
    danger: "✕",
    info: "ℹ"
  }[tone];
  const color = {
    success: "#16A34A",
    danger: "#EF4444",
    info: "var(--tagv-electric-blue)"
  }[tone];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: "10px",
      background: "var(--surface-card)",
      border: "1px solid var(--border-subtle)",
      borderRadius: "var(--radius-lg)",
      padding: "12px 16px",
      boxShadow: "var(--shadow-lg)",
      fontFamily: "var(--font-body)",
      fontSize: "13px",
      color: "var(--text-primary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color,
      fontWeight: 700
    }
  }, icon), message);
}
Object.assign(__ds_scope, { Toast });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Toast.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Tooltip.jsx
try { (() => {
function Tooltip({
  children,
  label
}) {
  const [show, setShow] = React.useState(false);
  return /*#__PURE__*/React.createElement("span", {
    style: {
      position: "relative",
      display: "inline-block"
    },
    onMouseEnter: () => setShow(true),
    onMouseLeave: () => setShow(false)
  }, children, show && /*#__PURE__*/React.createElement("span", {
    style: {
      position: "absolute",
      bottom: "calc(100% + 8px)",
      left: "50%",
      transform: "translateX(-50%)",
      background: "var(--tagv-navy-900)",
      color: "#fff",
      fontFamily: "var(--font-body)",
      fontSize: "12px",
      padding: "6px 10px",
      borderRadius: "var(--radius-sm)",
      whiteSpace: "nowrap",
      boxShadow: "var(--shadow-md)"
    }
  }, label));
}
Object.assign(__ds_scope, { Tooltip });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Tooltip.jsx", error: String((e && e.message) || e) }); }

// components/forms/Checkbox.jsx
try { (() => {
function Checkbox({
  label,
  checked = false
}) {
  const [on, setOn] = React.useState(checked);
  return /*#__PURE__*/React.createElement("label", {
    style: {
      display: "inline-flex",
      alignItems: "center",
      gap: "8px",
      fontFamily: "var(--font-body)",
      fontSize: "14px",
      color: "var(--text-primary)",
      cursor: "pointer"
    },
    onClick: () => setOn(!on)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: "18px",
      height: "18px",
      borderRadius: "6px",
      border: on ? "none" : "1.5px solid var(--border-default)",
      background: on ? "var(--tagv-gradient-primary)" : "transparent",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: "#fff",
      fontSize: "12px"
    }
  }, on ? "✓" : ""), label);
}
Object.assign(__ds_scope, { Checkbox });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Checkbox.jsx", error: String((e && e.message) || e) }); }

// components/forms/Input.jsx
try { (() => {
function Input({
  label,
  placeholder,
  icon,
  type = "text",
  disabled = false
}) {
  return /*#__PURE__*/React.createElement("label", {
    style: {
      fontFamily: "var(--font-body)",
      display: "flex",
      flexDirection: "column",
      gap: "6px"
    }
  }, label && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: "13px",
      fontWeight: 600,
      color: "var(--text-primary)"
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: "8px",
      background: disabled ? "var(--surface-sunken)" : "var(--surface-card)",
      border: "1px solid var(--border-default)",
      borderRadius: "var(--radius-md)",
      padding: "10px 14px"
    }
  }, icon, /*#__PURE__*/React.createElement("input", {
    type: type,
    placeholder: placeholder,
    disabled: disabled,
    style: {
      border: "none",
      outline: "none",
      background: "transparent",
      fontFamily: "var(--font-body)",
      fontSize: "14px",
      color: "var(--text-primary)",
      width: "100%"
    }
  })));
}
Object.assign(__ds_scope, { Input });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Input.jsx", error: String((e && e.message) || e) }); }

// components/forms/Select.jsx
try { (() => {
function Select({
  label,
  options = [],
  value
}) {
  return /*#__PURE__*/React.createElement("label", {
    style: {
      fontFamily: "var(--font-body)",
      display: "flex",
      flexDirection: "column",
      gap: "6px"
    }
  }, label && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: "13px",
      fontWeight: 600,
      color: "var(--text-primary)"
    }
  }, label), /*#__PURE__*/React.createElement("select", {
    defaultValue: value,
    style: {
      border: "1px solid var(--border-default)",
      borderRadius: "var(--radius-md)",
      padding: "10px 14px",
      fontFamily: "var(--font-body)",
      fontSize: "14px",
      color: "var(--text-primary)",
      background: "var(--surface-card)"
    }
  }, options.map(o => /*#__PURE__*/React.createElement("option", {
    key: o
  }, o))));
}
Object.assign(__ds_scope, { Select });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Select.jsx", error: String((e && e.message) || e) }); }

// components/forms/Switch.jsx
try { (() => {
function Switch({
  checked = false,
  label
}) {
  const [on, setOn] = React.useState(checked);
  return /*#__PURE__*/React.createElement("label", {
    style: {
      display: "inline-flex",
      alignItems: "center",
      gap: "10px",
      fontFamily: "var(--font-body)",
      fontSize: "14px",
      color: "var(--text-primary)",
      cursor: "pointer"
    },
    onClick: () => setOn(!on)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: "38px",
      height: "22px",
      borderRadius: "var(--radius-pill)",
      background: on ? "var(--tagv-gradient-primary)" : "var(--border-default)",
      position: "relative",
      transition: "background var(--duration-base) var(--ease-standard)",
      display: "inline-block"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      position: "absolute",
      top: "2px",
      left: on ? "18px" : "2px",
      width: "18px",
      height: "18px",
      borderRadius: "50%",
      background: "#fff",
      boxShadow: "var(--shadow-sm)",
      transition: "left var(--duration-base) var(--ease-standard)"
    }
  })), label);
}
Object.assign(__ds_scope, { Switch });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Switch.jsx", error: String((e && e.message) || e) }); }

// components/navigation/Tabs.jsx
try { (() => {
function Tabs({
  tabs = [],
  active = 0,
  onChange
}) {
  const [idx, setIdx] = React.useState(active);
  const select = i => {
    setIdx(i);
    onChange && onChange(i);
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: "4px",
      background: "var(--surface-sunken)",
      padding: "4px",
      borderRadius: "var(--radius-pill)",
      width: "fit-content",
      fontFamily: "var(--font-body)"
    }
  }, tabs.map((t, i) => /*#__PURE__*/React.createElement("div", {
    key: t,
    onClick: () => select(i),
    style: {
      padding: "8px 18px",
      borderRadius: "var(--radius-pill)",
      fontSize: "13px",
      fontWeight: 600,
      cursor: "pointer",
      color: i === idx ? "#fff" : "var(--text-secondary)",
      background: i === idx ? "var(--tagv-gradient-primary)" : "transparent",
      transition: "all var(--duration-base) var(--ease-standard)"
    }
  }, t)));
}
Object.assign(__ds_scope, { Tabs });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/Tabs.jsx", error: String((e && e.message) || e) }); }

__ds_ns.Badge = __ds_scope.Badge;

__ds_ns.Tag = __ds_scope.Tag;

__ds_ns.Button = __ds_scope.Button;

__ds_ns.Card = __ds_scope.Card;

__ds_ns.StatCard = __ds_scope.StatCard;

__ds_ns.Avatar = __ds_scope.Avatar;

__ds_ns.Dialog = __ds_scope.Dialog;

__ds_ns.Toast = __ds_scope.Toast;

__ds_ns.Tooltip = __ds_scope.Tooltip;

__ds_ns.Checkbox = __ds_scope.Checkbox;

__ds_ns.Input = __ds_scope.Input;

__ds_ns.Select = __ds_scope.Select;

__ds_ns.Switch = __ds_scope.Switch;

__ds_ns.Tabs = __ds_scope.Tabs;

})();
