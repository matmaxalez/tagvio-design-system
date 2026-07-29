'use server';

import { cookies } from 'next/headers';
import { LOCALE_COOKIE, isLocale } from '../../i18n/config';

// Persists the chosen locale in a cookie. The next request re-runs
// i18n/request.ts and serves the new language. Callers should router.refresh()
// afterwards so already-rendered Server Components pick up the change.
export async function setLocale(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    maxAge: 60 * 60 * 24 * 365, // 1 year
    sameSite: 'lax',
    path: '/',
  });
}
