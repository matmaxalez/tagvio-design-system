import { expect, test } from '@playwright/test';

test('root path redirects an unauthenticated visitor to login', async ({ page }) => {
  test.setTimeout(30000);
  await page.goto('/');
  // "/" -> redirect /dashboard -> guard bounces to /login (no session)
  await page.waitForURL('**/login');
  await expect(page.getByPlaceholder('you@example.com')).toBeVisible({ timeout: 15000 });
});
