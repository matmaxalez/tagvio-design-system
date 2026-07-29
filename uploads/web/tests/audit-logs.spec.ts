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

test.describe('Audit logs', () => {
  test.setTimeout(60000);

  test('audit log page loads after workspace creation with entries', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Audit User', `e2e-audit-${unique}@example.com`, 'Audit123!', `Audit WS ${unique}`);

    await gotoApp(page, '/dashboard/audit-logs');

    // The page should load the Audit Logs header
    await expect(page.getByText('Audit Logs')).toBeVisible({ timeout: 10000 });

    // After workspace creation there should be at least one log entry
    // (workspace.created action)
    await expect(
      page.locator('text=/workspace\\.created|workspace\\.updated/').first()
    ).toBeVisible({ timeout: 10000 });
  });

  test('audit log page shows empty state when no matching filter', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Audit Empty', `e2e-audit-e-${unique}@example.com`, 'AuditE123!', `AuditE WS ${unique}`);

    await gotoApp(page, '/dashboard/audit-logs');
    await expect(page.getByText('Audit Logs')).toBeVisible({ timeout: 10000 });

    // Filter by Publishing (hasn't happened yet) using the quick-filter pill button
    await page.getByRole('button', { name: 'Publishing' }).click();

    // Should show the empty state (no publishing events happened yet)
    await expect(page.getByText('No audit logs found')).toBeVisible({ timeout: 10000 });
  });
});
