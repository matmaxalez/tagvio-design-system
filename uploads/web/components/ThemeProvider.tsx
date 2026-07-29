'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  Theme,
  THEME_STORAGE_KEY,
  applyResolvedTheme,
  isTheme,
  readStoredTheme,
  resolveTheme,
} from '../lib/theme';

interface ThemeContextValue {
  /** The user's stored preference. */
  theme: Theme;
  /** The effective theme actually applied to the document. */
  resolved: 'light' | 'dark';
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('system');
  const [resolved, setResolved] = useState<'light' | 'dark'>('light');

  // Hydrate from storage on mount. The <html> class was already set by the
  // pre-hydration script, so this only syncs React state with the DOM.
  useEffect(() => {
    const stored = readStoredTheme();
    setThemeState(stored);
    setResolved(resolveTheme(stored));
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // storage may be unavailable (private mode) — apply for the session anyway
    }
    const effective = resolveTheme(next);
    setResolved(effective);
    applyResolvedTheme(effective);
  }, []);

  // Follow the OS setting live while the preference is 'system'.
  useEffect(() => {
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      const effective = resolveTheme('system');
      setResolved(effective);
      applyResolvedTheme(effective);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);

  // Keep tabs in sync when the preference changes elsewhere.
  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key !== THEME_STORAGE_KEY) return;
      const next = isTheme(e.newValue) ? e.newValue : 'system';
      setThemeState(next);
      const effective = resolveTheme(next);
      setResolved(effective);
      applyResolvedTheme(effective);
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, resolved, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within a ThemeProvider');
  return ctx;
}
