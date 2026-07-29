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

const TINY_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2d140000000049454e44ae426082',
  'hex',
);

test.describe('Media management', () => {
  test.setTimeout(60000);

  test('upload an image and see it in the grid', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Media Test', `e2e-media-${unique}@example.com`, 'Media123!', `Media WS ${unique}`);

    await gotoApp(page, '/dashboard/media');

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: TINY_PNG });

    await expect(page.getByText('uploaded successfully!')).toBeVisible({ timeout: 20000 });

    // The uploaded file should appear in the grid
    await expect(page.locator('img[alt="test.png"]').first()).toBeVisible({ timeout: 10000 });
  });

  test('upload and delete a media asset', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Delete Test', `e2e-del-${unique}@example.com`, 'Delete123!', `Delete WS ${unique}`);

    await gotoApp(page, '/dashboard/media');

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({ name: 'todelete.png', mimeType: 'image/png', buffer: TINY_PNG });
    await expect(page.getByText('uploaded successfully!')).toBeVisible({ timeout: 20000 });

    // Click the Details button for the uploaded asset to open the sidebar panel
    await page.getByRole('button', { name: 'Details' }).first().click({ timeout: 10000 });

    // Click Delete Media File — confirm in the in-app modal
    await page.getByRole('button', { name: 'Delete Media File' }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();

    await expect(page.getByText('Media asset deleted successfully.')).toBeVisible({ timeout: 10000 });
  });

  test('media page shows empty state when no files are uploaded', async ({ page }) => {
    const unique = Date.now();
    await registerAndSetup(page, 'Empty Media', `e2e-empty-${unique}@example.com`, 'Empty123!', `Empty WS ${unique}`);

    await gotoApp(page, '/dashboard/media');

    // Should show the empty state message (file input is intentionally hidden inside a label)
    await expect(page.getByText('No media files found.')).toBeVisible({ timeout: 10000 });
  });
});
