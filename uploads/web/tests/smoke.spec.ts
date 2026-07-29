import { expect, test, Page } from '@playwright/test';

// Next.js client-side routing can intercept a hard `page.goto` to a same-origin
// route and turn it into a soft navigation, which makes Playwright report
// net::ERR_ABORTED even though the browser ends up on the right page.
async function gotoApp(page: Page, path: string) {
  try {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
  } catch (err) {
    if (!(err instanceof Error) || !err.message.includes('ERR_ABORTED')) {
      throw err;
    }
  }
  await page.waitForURL(`**${path}`);
}

test('register, create workspace, login, connect account, create draft post', async ({ page }) => {
  test.setTimeout(90000);
  const unique = Date.now();
  const email = `e2e-${unique}@example.com`;
  const password = 'SmokeTest123!';
  const workspaceName = `E2E Workspace ${unique}`;

  // 1. Rejestracja nowego konta
  await page.goto('/register');
  await page.getByPlaceholder('Jane Doe').fill('E2E Smoke Test');
  await page.getByPlaceholder('you@example.com').fill(email);
  await page.getByPlaceholder('minimum 8 characters').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL('**/dashboard');

  // 2. Tworzenie workspace
  await expect(page.getByText('Welcome to Tagv!')).toBeVisible();
  await page.getByPlaceholder('e.g. My Company').fill(workspaceName);
  await page.getByRole('button', { name: 'Get Started' }).click();
  await expect(page.getByText('Content Studio').first()).toBeVisible();

  // Dismiss the onboarding wizard so it doesn't block the logout button
  await page.getByRole('button', { name: 'Skip' }).click({ timeout: 10000 });

  // 3. Zalogowanie (log out, then log back in with the same credentials)
  await page.getByTitle('Log out').click();
  await page.waitForURL('**/login');
  await page.getByPlaceholder('you@example.com').fill(email);
  await page.getByPlaceholder('minimum 8 characters').fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
  await page.waitForURL('**/dashboard');

  // Connect a (mock) social account so the composer can save a draft.
  await gotoApp(page, '/dashboard/social-accounts');
  await page.getByRole('button', { name: 'Connect account' }).first().click();
  await page.getByRole('button', { name: /youtube/i }).click();
  await page.waitForURL('**/dashboard/social-accounts');
  await expect(page.getByText('Mock Tagv Channel')).toBeVisible({ timeout: 15000 });

  // 4. Nawigacja do Content Studio
  await gotoApp(page, '/dashboard/content');
  await page.getByRole('button', { name: 'Create New Post' }).click();
  await page.waitForURL('**/dashboard/content/compose');

  // 5. Tworzenie draft posta
  await page.getByPlaceholder('Title (optional)').fill(`E2E draft ${unique}`);
  const accountCard = page.locator('button[type="button"]').filter({ hasText: /youtube/i }).first();
  await accountCard.click({ timeout: 45000 });
  await page.getByRole('button', { name: 'Save as Draft' }).click();

  await expect(page.getByText(/draft/i).first()).toBeVisible({ timeout: 15000 });
});
