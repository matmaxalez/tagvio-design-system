// Central i18n configuration: the set of supported locales, the base/fallback
// locale, and Accept-Language negotiation. Kept dependency-free so it can be
// unit-tested and imported from both server and edge contexts.

export const LOCALES = ['en', 'pl', 'de', 'fr', 'es', 'pt', 'it', 'ru', 'tr', 'ar', 'zh', 'hi', 'ja'] as const;
export type Locale = (typeof LOCALES)[number];

// Base language: also the fallback for missing translation keys and for
// visitors whose Accept-Language matches nothing we support.
export const DEFAULT_LOCALE: Locale = 'en';

export const LOCALE_COOKIE = 'locale';

// Native language names, shown in the language switcher.
export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  pl: 'Polski',
  de: 'Deutsch',
  fr: 'Français',
  es: 'Español',
  pt: 'Português',
  it: 'Italiano',
  ru: 'Русский',
  tr: 'Türkçe',
  ar: 'العربية',
  zh: '中文',
  hi: 'हिन्दी',
  ja: '日本語',
};

// Right-to-left locales. Used to set <html dir="rtl">.
export const RTL_LOCALES: readonly Locale[] = ['ar'];

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/** Text direction for a locale. */
export function localeDir(locale: Locale): 'rtl' | 'ltr' {
  return RTL_LOCALES.includes(locale) ? 'rtl' : 'ltr';
}

/**
 * Picks the best supported locale from an Accept-Language header value.
 * Handles quality values (`q=`) and region subtags (`de-DE` → `de`).
 * Returns DEFAULT_LOCALE when nothing matches or the header is empty.
 */
export function negotiateLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;

  const ranked = acceptLanguage
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const qParam = params.find((p) => p.trim().startsWith('q='));
      const q = qParam ? Number.parseFloat(qParam.trim().slice(2)) : 1;
      return { tag: tag.trim().toLowerCase(), q: Number.isNaN(q) ? 0 : q };
    })
    .filter((entry) => entry.tag.length > 0)
    .sort((a, b) => b.q - a.q);

  for (const { tag } of ranked) {
    const base = tag.split('-')[0];
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}

/**
 * Deep-merges translation messages so that keys missing from `override` fall
 * back to `base` (English). Only plain objects are merged recursively; any other
 * value in `override` replaces the base value.
 */
export function deepMergeMessages<T extends Record<string, unknown>>(base: T, override: Record<string, unknown>): T {
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const baseValue = out[key];
    if (
      isPlainObject(baseValue) &&
      isPlainObject(value)
    ) {
      out[key] = deepMergeMessages(baseValue, value);
    } else {
      out[key] = value;
    }
  }
  return out as T;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
