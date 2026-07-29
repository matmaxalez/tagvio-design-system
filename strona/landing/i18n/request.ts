import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { DEFAULT_LOCALE, LOCALE_COOKIE, deepMergeMessages, isLocale, negotiateLocale, type Locale } from './config';
import { NAMESPACES, type Namespace } from './namespaces';

// Resolves the active locale for a request: an explicit cookie wins; otherwise
// we negotiate from the Accept-Language header; otherwise the default (English).
async function resolveLocale(): Promise<Locale> {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(cookieLocale)) return cookieLocale;
  const acceptLanguage = (await headers()).get('accept-language');
  return negotiateLocale(acceptLanguage);
}

// Loads a single namespace, deep-merged over the English base so any key missing
// from pl/de transparently falls back to English.
async function loadNamespace(locale: Locale, ns: Namespace): Promise<Record<string, unknown>> {
  const base = (await import(`../messages/${DEFAULT_LOCALE}/${ns}.json`)).default as Record<string, unknown>;
  if (locale === DEFAULT_LOCALE) return base;
  const override = (await import(`../messages/${locale}/${ns}.json`)).default as Record<string, unknown>;
  return deepMergeMessages(base, override);
}

// Assembles the full message tree ({ Namespace: {...} }) for a locale.
async function loadMessages(locale: Locale): Promise<Record<string, unknown>> {
  const pairs = await Promise.all(
    NAMESPACES.map(async (ns) => [ns, await loadNamespace(locale, ns)] as const),
  );
  return Object.fromEntries(pairs);
}

export default getRequestConfig(async () => {
  const locale = await resolveLocale();
  return {
    locale,
    messages: await loadMessages(locale),
    // Never crash the render on a missing/malformed message in production; the
    // deep-merge above already covers most gaps, this is the last line of defense.
    onError() {
      // swallow in production; next-intl logs in development by default
    },
    getMessageFallback({ key, namespace }) {
      return namespace ? `${namespace}.${key}` : key;
    },
  };
});
