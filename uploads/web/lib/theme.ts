// Theme preference handling for the dashboard.
//
// Three user choices are supported — 'system' (default), 'light', 'dark'. The
// choice is persisted in localStorage and resolved to an effective light/dark
// value. The effective value is expressed by toggling the `dark` class on
// <html> (Tailwind is configured with darkMode: 'class'). To avoid a flash of
// the wrong theme on first paint, THEME_INIT_SCRIPT runs synchronously in the
// document <head> before React hydrates (see app/layout.tsx).

export type Theme = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'splot-theme';

export function isTheme(value: unknown): value is Theme {
  return value === 'system' || value === 'light' || value === 'dark';
}

/** Reads the stored preference, defaulting to 'system'. SSR-safe. */
export function readStoredTheme(): Theme {
  if (typeof window === 'undefined') return 'system';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

/** Resolves a preference to the effective 'light' | 'dark' value. */
export function resolveTheme(theme: Theme): 'light' | 'dark' {
  if (theme === 'system') {
    if (typeof window === 'undefined') return 'light';
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return theme;
}

/** Applies the effective theme by toggling the `dark` class on <html>. */
export function applyResolvedTheme(resolved: 'light' | 'dark'): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', resolved === 'dark');
}

// Runs before hydration to set the initial class with no flash. Kept dependency
// free and wrapped in try/catch so a blocked localStorage never breaks paint.
// Injected as an inline <script> with the CSP nonce.
export const THEME_INIT_SCRIPT = `(function(){try{var k='${THEME_STORAGE_KEY}';var t=localStorage.getItem(k);var m=window.matchMedia('(prefers-color-scheme: dark)').matches;var dark=t==='dark'||((t==='system'||t==null)&&m);document.documentElement.classList.toggle('dark',dark);}catch(e){}})();`;
