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

test.describe('Profile settings', () => {
  test.setTimeout(60000);

  test('display name update shows success message', async ({ page }) => {
    const unique = Date.now();
    const email = `e2e-profile-${unique}@example.com`;
    await registerAndSetup(page, 'Profile User', email, 'Profile123!', `Profile WS ${unique}`);

    await gotoApp(page, '/dashboard/profile');

    // Find the name input (the only enabled text input on this page) and update it
    const nameInput = page.locator('input[type="text"]').first();
    await nameInput.clear();
    await nameInput.fill('Updated Profile Name');

    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByText('Profile details updated successfully.')).toBeVisible({ timeout: 10000 });
  });

  test('password change with correct current password succeeds', async ({ page }) => {
    const unique = Date.now();
    const email = `e2e-pw-${unique}@example.com`;
    const oldPassword = 'OldPass123!';
    const newPassword = 'NewPass456!';

    await registerAndSetup(page, 'Password Test', email, oldPassword, `PW WS ${unique}`);

    await gotoApp(page, '/dashboard/profile');

    // Fill the change password form
    const inputs = page.locator('input[type="password"]');
    await inputs.nth(0).fill(oldPassword);
    await inputs.nth(1).fill(newPassword);
    await inputs.nth(2).fill(newPassword);

    await page.getByRole('button', { name: 'Change password' }).click();

    await expect(page.getByText('Password changed successfully.')).toBeVisible({ timeout: 10000 });
  });

  test('password change with wrong current password shows error', async ({ page }) => {
    const unique = Date.now();
    const email = `e2e-pw-err-${unique}@example.com`;
    const realPassword = 'RealPass123!';
    const wrongPassword = 'WrongPass999!';

    await registerAndSetup(page, 'PW Error Test', email, realPassword, `PW Err WS ${unique}`);

    await gotoApp(page, '/dashboard/profile');

    const inputs = page.locator('input[type="password"]');
    await inputs.nth(0).fill(wrongPassword);
    await inputs.nth(1).fill('NewPass456!');
    await inputs.nth(2).fill('NewPass456!');

    await page.getByRole('button', { name: 'Change password' }).click();

    // Should show the "Current password is incorrect." error from the API
    await expect(
      page.getByText('Current password is incorrect.')
    ).toBeVisible({ timeout: 10000 });
  });
});
