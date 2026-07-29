import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { LOCALES, DEFAULT_LOCALE } from './config';

const MESSAGES_DIR = join(__dirname, '..', 'messages');

// Collects every leaf key path (e.g. "dashboard" or "section.title") from an object.
function keyPaths(obj: Record<string, unknown>, prefix = ''): string[] {
  const paths: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      paths.push(...keyPaths(value as Record<string, unknown>, path));
    } else {
      paths.push(path);
    }
  }
  return paths.sort();
}

function readNamespace(locale: string, file: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(MESSAGES_DIR, locale, file), 'utf8'));
}

// Namespace files present in the base (English) locale define the required set.
const namespaceFiles = readdirSync(join(MESSAGES_DIR, DEFAULT_LOCALE)).filter((f) => f.endsWith('.json'));
const otherLocales = LOCALES.filter((l) => l !== DEFAULT_LOCALE);

describe('message catalog parity', () => {
  for (const file of namespaceFiles) {
    const baseKeys = keyPaths(readNamespace(DEFAULT_LOCALE, file));
    for (const locale of otherLocales) {
      it(`${locale}/${file} has exactly the same keys as ${DEFAULT_LOCALE}/${file}`, () => {
        const keys = keyPaths(readNamespace(locale, file));
        expect(keys).toEqual(baseKeys);
      });
    }
  }

  it('every locale has the same set of namespace files', () => {
    for (const locale of otherLocales) {
      const files = readdirSync(join(MESSAGES_DIR, locale)).filter((f) => f.endsWith('.json')).sort();
      expect(files).toEqual([...namespaceFiles].sort());
    }
  });
});
