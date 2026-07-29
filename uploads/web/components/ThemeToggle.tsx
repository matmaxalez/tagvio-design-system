'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Theme } from '../lib/theme';
import { useTheme } from './ThemeProvider';

const SunIcon = (
  <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
);

const MoonIcon = (
  <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
);

const SystemIcon = (
  <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /></svg>
);

const OPTIONS: { value: Theme; labelKey: string; icon: React.ReactNode }[] = [
  { value: 'system', labelKey: 'themeSystem', icon: SystemIcon },
  { value: 'light', labelKey: 'themeLight', icon: SunIcon },
  { value: 'dark', labelKey: 'themeDark', icon: MoonIcon },
];

export default function ThemeToggle() {
  const t = useTranslations('Common');
  const { theme, resolved, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Avoid a hydration mismatch: render the neutral system icon until mounted,
  // then reflect the actual resolved theme.
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const triggerIcon = !mounted ? SystemIcon : resolved === 'dark' ? MoonIcon : SunIcon;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-9 h-9 grid place-items-center rounded-[9px] text-[#5A6072] hover:bg-[#F6F6F8] hover:text-[#16181D] transition-colors dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        aria-label={t('themeAria')}
        aria-haspopup="menu"
        aria-expanded={open}
        title={t('theme')}
      >
        {triggerIcon}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 z-50 w-40 py-1 bg-white border border-[#EAEAEF] rounded-[10px] shadow-[0_8px_28px_rgba(16,18,29,.12)] dark:bg-slate-900 dark:border-slate-700 dark:shadow-[0_8px_28px_rgba(0,0,0,.55)]"
        >
          {OPTIONS.map((opt) => {
            const active = theme === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setTheme(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium transition-colors ${
                  active
                    ? 'text-[#2A36B6] bg-[#F5F5FD] dark:text-[#A5ADFF] dark:bg-slate-800'
                    : 'text-[#5A6072] hover:bg-[#F6F6F8] dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex-none">{opt.icon}</span>
                <span className="flex-1 text-left">{t(opt.labelKey)}</span>
                {active && (
                  <svg className="w-3.5 h-3.5 flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
