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

test.describe('Dashboard page navigation', () => {
  test.setTimeout(60000);

  test('analytics page loads and shows heading', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Analytics User', `e2e-analytics-${unique}@example.com`, 'Analytics123!', `Analytics WS ${unique}`);

    await gotoApp(page, '/dashboard/analytics');

    await expect(page.getByRole('heading', { name: 'Statistics and Analytics' })).toBeVisible({ timeout: 15000 });
  });

  test('calendar page loads and shows heading', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Calendar User', `e2e-calendar-${unique}@example.com`, 'Calendar123!', `Calendar WS ${unique}`);

    await gotoApp(page, '/dashboard/calendar');

    await expect(page.getByRole('heading', { name: 'Publishing Calendar' })).toBeVisible({ timeout: 15000 });
  });

  test('approvals page loads and shows heading', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Approvals User', `e2e-approvals-${unique}@example.com`, 'Approvals123!', `Approvals WS ${unique}`);

    await gotoApp(page, '/dashboard/approvals');

    await expect(page.getByRole('heading', { name: 'Approvals' })).toBeVisible({ timeout: 15000 });
  });

  test('approvals page shows empty state when no pending approvals', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Approvals Empty', `e2e-apprempty-${unique}@example.com`, 'ApprEmpty123!', `AppremptyWS ${unique}`);

    await gotoApp(page, '/dashboard/approvals');

    await expect(page.getByText('No posts waiting for approval')).toBeVisible({ timeout: 15000 });
  });

  test('comments page loads and shows heading', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Comments User', `e2e-comments-${unique}@example.com`, 'Comments123!', `Comments WS ${unique}`);

    await gotoApp(page, '/dashboard/comments');

    await expect(page.getByRole('heading', { name: 'Comments' })).toBeVisible({ timeout: 15000 });
  });

  test('scheduler page loads and shows heading', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Scheduler User', `e2e-scheduler-${unique}@example.com`, 'Scheduler123!', `Scheduler WS ${unique}`);

    await gotoApp(page, '/dashboard/scheduler');

    await expect(page.getByRole('heading', { name: 'Publishing Scheduler' })).toBeVisible({ timeout: 15000 });
  });

  test('social accounts page loads and shows connect button', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Social User', `e2e-social-${unique}@example.com`, 'Social123!', `Social WS ${unique}`);

    await gotoApp(page, '/dashboard/social-accounts');

    await expect(page.getByRole('heading', { name: 'Social Accounts' })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('button', { name: 'Connect account' }).first()).toBeVisible({ timeout: 10000 });
  });

  test('agency page loads and shows panel heading', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Agency User', `e2e-agency-${unique}@example.com`, 'Agency123!', `Agency WS ${unique}`);

    await gotoApp(page, '/dashboard/agency');

    await expect(page.getByRole('heading', { name: 'Agency panel' })).toBeVisible({ timeout: 15000 });
  });

  test('content studio page loads and shows create button', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Content User', `e2e-content-${unique}@example.com`, 'Content123!', `Content WS ${unique}`);

    await gotoApp(page, '/dashboard/content');

    await expect(page.getByRole('heading', { name: 'Content Studio' })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('button', { name: 'Create New Post' })).toBeVisible({ timeout: 10000 });
  });
});
