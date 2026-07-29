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

async function submitPostForApproval(page: Page, title: string, opts: { connectYouTube?: boolean } = {}) {
  if (opts.connectYouTube !== false) {
    await gotoApp(page, '/dashboard/social-accounts');
    await page.getByRole('button', { name: 'Connect account' }).first().click();
    await page.getByRole('button', { name: /youtube/i }).click();
    await page.waitForURL('**/dashboard/social-accounts');
    await expect(page.getByText('Mock Tagv Channel')).toBeVisible({ timeout: 15000 });
  }

  await gotoApp(page, '/dashboard/content');
  await page.getByRole('button', { name: 'Create New Post' }).click();
  await page.waitForURL('**/dashboard/content/compose');
  await page.getByPlaceholder('Title (optional)').fill(title);

  await page.locator('button[type="button"]').filter({ hasText: /youtube/i }).first().click({ timeout: 15000 });

  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles({
    name: 'test.mp4',
    mimeType: 'video/mp4',
    buffer: Buffer.from('0000000866747970', 'hex'),
  });
  await expect(page.getByText('test.mp4')).toBeVisible({ timeout: 15000 });

  await page.getByRole('button', { name: 'Save as Draft' }).click();
  await page.waitForURL('**/dashboard/content');

  await page.getByRole('button', { name: 'Edit' }).first().click();
  await page.getByRole('button', { name: 'Send for Approval' }).click();
  await expect(page.getByText('Post sent for approval.')).toBeVisible({ timeout: 15000 });
}

test.describe('Approvals dashboard', () => {
  test.setTimeout(150000);

  test('approvals page shows empty state when no posts are pending', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Empty Appr', `e2e-appr-empty-${unique}@example.com`, 'ApprE123!', `ApprE WS ${unique}`);

    await gotoApp(page, '/dashboard/approvals');

    await expect(page.getByText('No posts waiting for approval')).toBeVisible({ timeout: 10000 });
  });

  test('approve and reject pending posts', async ({ page }) => {
    const unique = Date.now();
    const approveTitle = `Approval Test ${unique}`;
    const rejectTitle = `Reject Test ${unique}`;

    await registerAndSetup(page, 'Appr User', `e2e-appr-${unique}@example.com`, 'Appr123!', `Appr WS ${unique}`);

    // Submit two posts for approval; YouTube connected only on the first call
    await submitPostForApproval(page, approveTitle);
    await submitPostForApproval(page, rejectTitle, { connectYouTube: false });

    await gotoApp(page, '/dashboard/approvals');

    // Approve using article-scoped selectors so order in the list does not matter
    const approveArticle = page.locator('article').filter({ hasText: approveTitle });
    await expect(approveArticle.getByRole('heading', { name: approveTitle })).toBeVisible({ timeout: 15000 });
    await approveArticle.getByRole('button', { name: 'Approve' }).click();
    await expect(page.getByText('Post approved and moved to ready to schedule.')).toBeVisible({ timeout: 10000 });
    await expect(approveArticle).not.toBeVisible({ timeout: 5000 });

    // Reject using article-scoped selectors
    const rejectArticle = page.locator('article').filter({ hasText: rejectTitle });
    await expect(rejectArticle.getByRole('heading', { name: rejectTitle })).toBeVisible({ timeout: 15000 });
    await rejectArticle.getByPlaceholder('Optional note for the editor').fill('Please revise before publishing.');
    await rejectArticle.getByRole('button', { name: 'Reject' }).click();
    await expect(page.getByText('Post rejected and returned to the author for edits.')).toBeVisible({ timeout: 10000 });
    await expect(rejectArticle).not.toBeVisible({ timeout: 5000 });
  });
});
