import { expect, test } from '@playwright/test';

function extractNonce(csp: string): string | null {
  const m = csp.match(/nonce-([A-Za-z0-9+/=]+)'/);
  return m ? m[1] : null;
}

test.describe('CSP nonce headers', () => {
  test.setTimeout(30000);

  test('page response sets Content-Security-Policy with a nonce', async ({ page }) => {
    const response = await page.goto('/login');
    expect(response).not.toBeNull();
    const csp = response!.headers()['content-security-policy'] ?? '';
    expect(csp).toContain('script-src');
    expect(csp).toMatch(/nonce-[A-Za-z0-9+/=]+/);
    // Check only the script-src segment — style-src legitimately has 'unsafe-inline'
    const scriptSrc = csp.match(/script-src ([^;]+)/)?.[1] ?? '';
    expect(scriptSrc).toContain("'self'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'strict-dynamic'");
  });

  test('nonce is unique on every page request', async ({ page }) => {
    const r1 = await page.goto('/login');
    const nonce1 = extractNonce(r1!.headers()['content-security-policy'] ?? '');

    const r2 = await page.goto('/register');
    const nonce2 = extractNonce(r2!.headers()['content-security-policy'] ?? '');

    expect(nonce1).toBeTruthy();
    expect(nonce2).toBeTruthy();
    expect(nonce1).not.toBe(nonce2);
  });

  test('page hydrates correctly — no CSP violations in console', async ({ page }) => {
    const cspViolations: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && msg.text().toLowerCase().includes('content security policy')) {
        cspViolations.push(msg.text());
      }
    });

    const response = await page.goto('/login');
    const csp = response!.headers()['content-security-policy'] ?? '';
    expect(extractNonce(csp)).toBeTruthy();

    // React must hydrate for this to appear — proves inline scripts ran
    await expect(page.getByPlaceholder('you@example.com')).toBeVisible({ timeout: 15000 });
    expect(cspViolations).toHaveLength(0);
  });
});
