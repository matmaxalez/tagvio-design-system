import { expect, test, Page } from '@playwright/test';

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

async function registerAndSetup(page: Page, name: string, email: string, password: string, workspaceName: string) {
  await page.goto('/register');
  await page.getByPlaceholder('Jane Doe').fill(name);
  await page.getByPlaceholder('you@example.com').fill(email);
  await page.getByPlaceholder('minimum 8 characters').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL('**/dashboard');
  await expect(page.getByPlaceholder('e.g. My Company')).toBeVisible({ timeout: 30000 });
  await page.getByPlaceholder('e.g. My Company').fill(workspaceName);
  await page.getByRole('button', { name: 'Get Started' }).click();
  await expect(page.getByText('Content Studio').first()).toBeVisible();

  await page.getByRole('button', { name: 'Skip' }).click({ timeout: 10000 });
}

test.describe('Competitor tracking', () => {
  test.setTimeout(60000);

  test('add a competitor profile shows success message', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Comp Test', `e2e-comp-${unique}@example.com`, 'Comp123!', `Comp WS ${unique}`);

    await gotoApp(page, '/dashboard/competitors');

    // Fill handle and add
    await page.getByPlaceholder('Handle (e.g. @channel)').fill('testhandle');
    await page.getByRole('button', { name: 'Add profile' }).click();

    await expect(page.getByText('Profile added.')).toBeVisible({ timeout: 15000 });
  });

  test('competitor page loads and shows add-profile form', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Comp Nav', `e2e-comp-nav-${unique}@example.com`, 'CompNav123!', `CompNav WS ${unique}`);

    await gotoApp(page, '/dashboard/competitors');

    await expect(page.getByText('Add tracked profile')).toBeVisible({ timeout: 10000 });
    await expect(page.getByPlaceholder('Handle (e.g. @channel)')).toBeVisible();
  });
});
