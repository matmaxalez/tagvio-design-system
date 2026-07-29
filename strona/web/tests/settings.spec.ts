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

  await expect(page.getByText('Welcome to Tagv!')).toBeVisible();
  await page.getByPlaceholder('e.g. My Company').fill(workspaceName);
  await page.getByRole('button', { name: 'Get Started' }).click();
  await expect(page.getByText('Content Studio').first()).toBeVisible();

  await page.getByRole('button', { name: 'Skip' }).click({ timeout: 10000 });
}

test.describe('Settings', () => {
  test.setTimeout(60000);

  test('workspace name update saves successfully', async ({ page }) => {
    const unique = Date.now();
    const email = `e2e-settings-${unique}@example.com`;
    const workspaceName = `Settings WS ${unique}`;
    const updatedName = `Updated WS ${unique}`;

    await registerAndSetup(page, 'Settings Test', email, 'Settings123!', workspaceName);

    await gotoApp(page, '/dashboard/settings');

    // The general tab should be active by default — update workspace name
    const nameInput = page.locator('input[type="text"]').first();
    await nameInput.clear();
    await nameInput.fill(updatedName);

    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByText('Workspace settings updated successfully.')).toBeVisible({ timeout: 10000 });
  });

  test('invite team member generates an invitation link', async ({ page }) => {
    const unique = Date.now();
    const email = `e2e-invite-owner-${unique}@example.com`;
    const inviteeEmail = `e2e-invite-member-${unique}@example.com`;

    await registerAndSetup(page, 'Invite Owner', email, 'InviteTest123!', `Invite WS ${unique}`);

    await gotoApp(page, '/dashboard/settings');

    // Click the "Team members" tab and wait for invite form
    await page.getByRole('button', { name: /Team members/ }).click();
    await page.waitForSelector('input[placeholder="user@example.com"]');

    // Fill the invite form
    await page.getByPlaceholder('user@example.com').fill(inviteeEmail);

    // Click send invitation
    await page.getByRole('button', { name: 'Send invitation' }).click();

    // Should show success with a link (full text includes more after the exclamation mark)
    await expect(page.getByText(/Invitation generated!/)).toBeVisible({ timeout: 10000 });
  });

  test('inviting own email shows an error', async ({ page }) => {
    const unique = Date.now();
    const email = `e2e-self-invite-${unique}@example.com`;

    await registerAndSetup(page, 'Self Invite', email, 'SelfInvite123!', `SelfInvite WS ${unique}`);

    await gotoApp(page, '/dashboard/settings');
    await page.getByRole('button', { name: /Team members/ }).click();

    // Wait for the invite form to be visible after tab switch
    await page.waitForSelector('input[placeholder="user@example.com"]');

    // Fill with own email
    await page.getByPlaceholder('user@example.com').fill(email);
    await page.getByRole('button', { name: 'Send invitation' }).click();

    // Should show an error (already a member)
    await expect(
      page.getByText(/already.*member|jest już.*członkiem/i).first()
    ).toBeVisible({ timeout: 10000 });
  });
});
