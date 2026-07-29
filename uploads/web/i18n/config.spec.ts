import { deepMergeMessages, isLocale, negotiateLocale } from './config';

describe('negotiateLocale', () => {
  it('returns the default locale for empty/absent headers', () => {
    expect(negotiateLocale(null)).toBe('en');
    expect(negotiateLocale(undefined)).toBe('en');
    expect(negotiateLocale('')).toBe('en');
  });

  it('matches a simple supported language', () => {
    expect(negotiateLocale('de')).toBe('de');
    expect(negotiateLocale('pl')).toBe('pl');
  });

  it('strips region subtags (de-DE → de)', () => {
    expect(negotiateLocale('de-DE')).toBe('de');
    expect(negotiateLocale('pl-PL,pl;q=0.9')).toBe('pl');
  });

  it('respects quality values when ranking', () => {
    // The highest-quality supported language wins ('sv' is unsupported and skipped).
    expect(negotiateLocale('sv;q=1.0,de;q=0.8,en;q=0.9')).toBe('en');
    expect(negotiateLocale('sv;q=1.0,de;q=0.9,en;q=0.8')).toBe('de');
  });

  it('falls back to default when nothing is supported', () => {
    expect(negotiateLocale('sv-SE,no;q=0.9,fi;q=0.8')).toBe('en');
  });

  it('handles messy whitespace and casing', () => {
    expect(negotiateLocale('  DE-de , EN;q=0.5 ')).toBe('de');
  });
});

describe('isLocale', () => {
  it('accepts supported locales only', () => {
    expect(isLocale('en')).toBe(true);
    expect(isLocale('pl')).toBe(true);
    expect(isLocale('de')).toBe(true);
    expect(isLocale('fr')).toBe(true);
    expect(isLocale('ja')).toBe(true);
    expect(isLocale('sv')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
    expect(isLocale(42)).toBe(false);
  });
});

describe('deepMergeMessages', () => {
  it('overlays overrides while keeping missing keys from the base', () => {
    const base = { Common: { save: 'Save', cancel: 'Cancel' }, Nav: { home: 'Home' } };
    const override = { Common: { save: 'Zapisz' } };
    expect(deepMergeMessages(base, override)).toEqual({
      Common: { save: 'Zapisz', cancel: 'Cancel' },
      Nav: { home: 'Home' },
    });
  });

  it('does not mutate the base object', () => {
    const base = { Common: { save: 'Save' } };
    const override = { Common: { save: 'Zapisz' } };
    deepMergeMessages(base, override);
    expect(base.Common.save).toBe('Save');
  });
});
