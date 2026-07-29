'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { setLocale } from '../app/actions/locale';
import { getAccessToken, updateMyLocale } from '../lib/api';
import { LOCALES, LOCALE_LABELS, type Locale } from '../i18n/config';

const FLAGS: Record<Locale, string> = {
  en: '🇬🇧',
  pl: '🇵🇱',
  de: '🇩🇪',
  fr: '🇫🇷',
  es: '🇪🇸',
  pt: '🇵🇹',
  it: '🇮🇹',
  ru: '🇷🇺',
  tr: '🇹🇷',
  ar: '🇸🇦',
  zh: '🇨🇳',
  hi: '🇮🇳',
  ja: '🇯🇵',
};

const GlobeIcon = (
  <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></svg>
);

export default function LanguageSwitcher() {
  const activeLocale = useLocale() as Locale;
  const t = useTranslations('Common');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const choose = (locale: Locale) => {
    setOpen(false);
    if (locale === activeLocale) return;
    startTransition(async () => {
      await setLocale(locale);
      // Persist to the account (for localized emails) when signed in; best-effort.
      if (getAccessToken()) {
        void updateMyLocale(locale).catch(() => {});
      }
      router.refresh();
    });
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={isPending}
        className="w-9 h-9 grid place-items-center rounded-[9px] text-[#5A6072] hover:bg-[#F6F6F8] hover:text-[#16181D] transition-colors disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        aria-label={t('languageAria')}
        aria-haspopup="menu"
        aria-expanded={open}
        title={t('language')}
      >
        {GlobeIcon}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 z-50 w-44 max-h-[70vh] overflow-y-auto py-1 bg-white border border-[#EAEAEF] rounded-[10px] shadow-[0_8px_28px_rgba(16,18,29,.12)] dark:bg-slate-900 dark:border-slate-700 dark:shadow-[0_8px_28px_rgba(0,0,0,.55)]"
        >
          {LOCALES.map((locale) => {
            const active = locale === activeLocale;
            return (
              <button
                key={locale}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => choose(locale)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium transition-colors ${
                  active
                    ? 'text-[#2A36B6] bg-[#F5F5FD] dark:text-[#A5ADFF] dark:bg-slate-800'
                    : 'text-[#5A6072] hover:bg-[#F6F6F8] dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex-none text-base leading-none">{FLAGS[locale]}</span>
                <span className="flex-1 text-left">{LOCALE_LABELS[locale]}</span>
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
