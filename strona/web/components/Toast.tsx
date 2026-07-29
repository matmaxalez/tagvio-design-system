'use client';

import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { useTranslations } from 'next-intl';

// ─── Types ────────────────────────────────────────────────────────────────────

type ToastType = 'success' | 'error' | 'info' | 'warning';

type Toast = {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
};

type ToastContextValue = {
  toast: (type: ToastType, title: string, message?: string) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
};

// ─── Context ─────────────────────────────────────────────────────────────────

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

// ─── Icons ───────────────────────────────────────────────────────────────────

const ICONS: Record<ToastType, string> = {
  success: '✓',
  error: '✕',
  info: 'ℹ',
  warning: '⚠',
};

const COLORS: Record<ToastType, { bar: string; icon: string; bg: string }> = {
  success: { bar: 'bg-emerald-500', icon: 'text-emerald-400', bg: 'bg-slate-900 border-emerald-800/40' },
  error:   { bar: 'bg-red-500',     icon: 'text-red-400',     bg: 'bg-slate-900 border-red-800/40'     },
  info:    { bar: 'bg-violet-500',    icon: 'text-violet-400',    bg: 'bg-slate-900 border-violet-800/40'    },
  warning: { bar: 'bg-amber-500',   icon: 'text-amber-400',   bg: 'bg-slate-900 border-amber-800/40'   },
};

// ─── Provider ─────────────────────────────────────────────────────────────────

export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('Common');
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((type: ToastType, title: string, message?: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-4), { id, type, title, message }]);
    setTimeout(() => dismiss(id), 4000);
  }, [dismiss]);

  const success = useCallback((title: string, msg?: string) => toast('success', title, msg), [toast]);
  const error   = useCallback((title: string, msg?: string) => toast('error',   title, msg), [toast]);
  const info    = useCallback((title: string, msg?: string) => toast('info',    title, msg), [toast]);

  return (
    <ToastContext.Provider value={{ toast, success, error, info }}>
      {children}

      {/* Toast container */}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-3 pointer-events-none"
        style={{ maxWidth: '360px', width: '100%' }}
      >
        {toasts.map((item) => {
          const c = COLORS[item.type];
          return (
            <div
              key={item.id}
              className={`pointer-events-auto relative flex items-start gap-3 rounded-xl border px-4 py-3 shadow-2xl ${c.bg} animate-slide-in`}
              style={{ animation: 'slideIn 0.25s ease-out' }}
            >
              {/* Accent bar */}
              <div className={`absolute left-0 top-2 bottom-2 w-1 rounded-full ${c.bar}`} />

              {/* Icon */}
              <span className={`mt-0.5 text-sm font-bold ${c.icon} ml-2`}>{ICONS[item.type]}</span>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white leading-snug">{item.title}</p>
                {item.message && (
                  <p className="text-xs text-slate-400 mt-0.5 leading-snug">{item.message}</p>
                )}
              </div>

              {/* Dismiss */}
              <button
                onClick={() => dismiss(item.id)}
                aria-label={t('close')}
                className="text-slate-500 hover:text-white text-lg leading-none ml-1 mt-0.5 shrink-0"
              >
                ×
              </button>
            </div>
          );
        })}
      </div>

      <style>{`
        @keyframes slideIn {
          from { opacity: 0; transform: translateX(24px); }
          to   { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </ToastContext.Provider>
  );
}
