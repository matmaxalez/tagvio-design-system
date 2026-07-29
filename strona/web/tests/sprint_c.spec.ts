import { expect, test, Page } from '@playwright/test';
import { authenticator } from 'otplib';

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

test.describe('Sprint C E2E Tests', () => {
  test.setTimeout(90000);

  test('2FA Setup and Login Flow', async ({ page }) => {
    const unique = Date.now();
    const email = `e2e-2fa-${unique}@example.com`;
    const password = 'TwoFactorTest123!';
    const workspaceName = `2FA Workspace ${unique}`;

    // 1. Register new account
    await page.goto('/register');
    await page.getByPlaceholder('Jane Doe').fill('E2E 2FA Test');
    await page.getByPlaceholder('you@example.com').fill(email);
    await page.getByPlaceholder('minimum 8 characters').fill(password);
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForURL('**/dashboard');

    // 2. Create workspace
    await expect(page.getByText('Welcome to Tagv!')).toBeVisible();
    await page.getByPlaceholder('e.g. My Company').fill(workspaceName);
    await page.getByRole('button', { name: 'Get Started' }).click();
    await expect(page.getByText('Content Studio').first()).toBeVisible();

    // 3. Skip onboarding wizard
    await page.getByRole('button', { name: 'Skip' }).click({ timeout: 15000 });

    // 4. Navigate to Settings -> Enable 2FA
    await gotoApp(page, '/dashboard/settings');
    await page.getByRole('button', { name: 'Security' }).click();
    await page.getByRole('button', { name: 'Enable 2FA' }).click();
    await page.getByRole('button', { name: 'Get Started' }).click();

    // Click "Can't scan? Enter key manually"
    await page.getByRole('button', { name: "Can't scan? Enter key manually" }).click();
    
    // Read manual setup key
    const secretText = await page.locator('.tfa-manual-key code').innerText();
    const cleanSecret = secretText.replace(/\s+/g, '').trim();

    // Generate TOTP token
    const token = authenticator.generate(cleanSecret);

    // Fill code and click Enable 2FA
    await page.getByPlaceholder('000000').fill(token);
    await page.getByRole('button', { name: 'Enable 2FA' }).click();

    // Expect "Two-Factor Authentication Enabled!"
    await expect(page.getByText('Two-Factor Authentication Enabled!')).toBeVisible({ timeout: 10000 });

    // Click "I've saved my codes"
    await page.getByRole('button', { name: "I've saved my codes" }).click();

    // 5. Logout
    await page.getByTitle('Log out').click();
    await page.waitForURL('**/login');

    // 6. Login back (should challenge 2FA)
    await page.getByPlaceholder('you@example.com').fill(email);
    await page.getByPlaceholder('minimum 8 characters').fill(password);
    await page.getByRole('button', { name: 'Login' }).click();

    // Verify 2FA challenge is shown
    await expect(page.getByText('Two-Factor Authentication')).toBeVisible({ timeout: 10000 });

    // Generate new token
    const loginToken = authenticator.generate(cleanSecret);

    // Fill 2FA code in login form
    await page.getByPlaceholder('000000').fill(loginToken);
    await page.getByRole('button', { name: 'Continue' }).click();

    // Expect success login
    await page.waitForURL('**/dashboard');
    await expect(page.getByText('Content Studio').first()).toBeVisible();
  });

  test('Upload -> Compose -> Schedule -> Publish & Retry Flows', async ({ page }) => {
    const unique = Date.now();
    const email = `e2e-pub-${unique}@example.com`;
    const password = 'PublishTest123!';
    const workspaceName = `Publish Workspace ${unique}`;

    // 1. Register & Workspace Setup
    await page.goto('/register');
    await page.getByPlaceholder('Jane Doe').fill('E2E Publish Test');
    await page.getByPlaceholder('you@example.com').fill(email);
    await page.getByPlaceholder('minimum 8 characters').fill(password);
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForURL('**/dashboard');
    await expect(page.getByPlaceholder('e.g. My Company')).toBeVisible({ timeout: 30000 });
    await page.getByPlaceholder('e.g. My Company').fill(workspaceName);
    await page.getByRole('button', { name: 'Get Started' }).click();
    await expect(page.getByText('Content Studio').first()).toBeVisible();

    await page.getByRole('button', { name: 'Skip' }).click({ timeout: 15000 });

    // 2. Connect mock social account
    await gotoApp(page, '/dashboard/social-accounts');
    await page.getByRole('button', { name: 'Connect account' }).first().click();
    await page.getByRole('button', { name: /youtube/i }).click();
    await page.waitForURL('**/dashboard/social-accounts');
    await expect(page.getByText('Mock Tagv Channel')).toBeVisible({ timeout: 15000 });

    // 3. Upload Media Asset
    await gotoApp(page, '/dashboard/media');
    
    // Inject mock file
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'test.png',
      mimeType: 'image/png',
      buffer: Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2d140000000049454e44ae426082', 'hex')
    });

    // Wait for upload success
    await expect(page.getByText('uploaded successfully!')).toBeVisible({ timeout: 20000 });

    // 4. Compose Post with Uploaded Media
    await gotoApp(page, '/dashboard/content');
    await page.getByRole('button', { name: 'Create New Post' }).click();
    await page.waitForURL('**/dashboard/content/compose');

    await page.getByPlaceholder('Title (optional)').fill(`E2E mock publish ${unique}`);
    
    // Select YouTube account
    const accountCard = page.locator('button[type="button"]').filter({ hasText: /youtube/i }).first();
    await accountCard.click({ timeout: 15000 });

    // Attach media file directly in Composer (must be video for YouTube Shorts)
    const composerFileInput = page.locator('input[type="file"]');
    await composerFileInput.setInputFiles({
      name: 'test.mp4',
      mimeType: 'video/mp4',
      buffer: Buffer.from('0000000866747970', 'hex')
    });
    // Wait for upload to complete (compose page shows filename once media is ready)
    await expect(page.getByText('test.mp4')).toBeVisible({ timeout: 15000 });

    // Schedule the publication: click Schedule to reveal datetime picker, fill future time, confirm
    await page.getByRole('button', { name: 'Schedule' }).click();
    // Fill a future datetime (1 hour from now formatted as YYYY-MM-DDTHH:MM)
    const future = new Date(Date.now() + 3600000);
    const pad = (n: number) => String(n).padStart(2, '0');
    const futureStr = `${future.getFullYear()}-${pad(future.getMonth()+1)}-${pad(future.getDate())}T${pad(future.getHours())}:${pad(future.getMinutes())}`;
    await page.locator('input[type="datetime-local"]').fill(futureStr);
    await page.getByRole('button', { name: 'Confirm schedule' }).click();

    // Expect to be back on Content Studio list showing the scheduled post
    await page.waitForURL('**/dashboard/content');
    await expect(page.getByText(/scheduled/i).first()).toBeVisible({ timeout: 15000 });

    // 5. Navigate to Scheduler -> Trigger Immediate Publish
    await gotoApp(page, '/dashboard/scheduler');
    await expect(page.locator('span', { hasText: `E2E mock publish ${unique}` }).first()).toBeVisible({ timeout: 15000 });

    // Click "Publish Now" – confirm in the in-app modal
    await page.getByRole('button', { name: 'Publish Now' }).first().click();
    await page.getByRole('button', { name: 'Confirm' }).click();
    // Wait for the mock publisher (500 ms) + BullMQ worker overhead before refreshing
    await page.waitForTimeout(3000);
    await page.getByRole('button', { name: 'Refresh Status' }).click();

    // Expect status to become published
    await expect(page.locator('table span', { hasText: 'published' }).first()).toBeVisible({ timeout: 25000 });

    // 6. Test Failed Publish & Retry
    await gotoApp(page, '/dashboard/content');
    await page.getByRole('button', { name: 'Create New Post' }).click();
    await page.waitForURL('**/dashboard/content/compose');

    // Title includes 'transient-error' to trigger transient failure mock hook
    await page.getByPlaceholder('Title (optional)').fill(`E2E transient-error publish ${unique}`);

    // Select account
    await page.locator('button[type="button"]').filter({ hasText: /youtube/i }).first().click();

    // Attach media so publisher reaches the transient-error title check (must be video for YouTube Shorts)
    const transientFileInput = page.locator('input[type="file"]');
    await transientFileInput.setInputFiles({
      name: 'test.mp4',
      mimeType: 'video/mp4',
      buffer: Buffer.from('0000000866747970', 'hex')
    });
    await expect(page.getByText('test.mp4')).toBeVisible({ timeout: 15000 });

    // Schedule it: reveal datetime picker, fill future time, confirm
    await page.getByRole('button', { name: 'Schedule' }).click();
    const future2 = new Date(Date.now() + 3600000);
    const pad2 = (n: number) => String(n).padStart(2, '0');
    const futureStr2 = `${future2.getFullYear()}-${pad2(future2.getMonth()+1)}-${pad2(future2.getDate())}T${pad2(future2.getHours())}:${pad2(future2.getMinutes())}`;
    await page.locator('input[type="datetime-local"]').fill(futureStr2);
    await page.getByRole('button', { name: 'Confirm schedule' }).click();

    await page.waitForURL('**/dashboard/content');
    
    // Trigger it in Scheduler
    await gotoApp(page, '/dashboard/scheduler');
    await expect(page.locator('span', { hasText: `E2E transient-error publish ${unique}` }).first()).toBeVisible({ timeout: 15000 });

    // Confirm the in-app modal for this publish too
    await page.getByRole('button', { name: 'Publish Now' }).first().click();
    await page.getByRole('button', { name: 'Confirm' }).click();
    await page.waitForTimeout(3000);
    await page.getByRole('button', { name: 'Refresh Status' }).click();

    // Verify it transitions to 'retry pending' status
    await expect(page.locator('table span', { hasText: 'retry pending' }).first()).toBeVisible({ timeout: 25000 });
  });

  test('Workspace Isolation Negative & Public Review Approval Flow', async ({ page }) => {
    const unique = Date.now();
    const emailA = `e2e-a-${unique}@example.com`;
    const emailB = `e2e-b-${unique}@example.com`;
    const password = 'WorkspaceTest123!';

    // 1. Setup User A
    await page.goto('/register');
    await page.getByPlaceholder('Jane Doe').fill('User A');
    await page.getByPlaceholder('you@example.com').fill(emailA);
    await page.getByPlaceholder('minimum 8 characters').fill(password);
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForURL('**/dashboard');
    await expect(page.getByPlaceholder('e.g. My Company')).toBeVisible({ timeout: 30000 });
    await page.getByPlaceholder('e.g. My Company').fill(`Workspace A ${unique}`);
    await page.getByRole('button', { name: 'Get Started' }).click();
    await expect(page.getByText('Content Studio').first()).toBeVisible();

    await page.getByRole('button', { name: 'Skip' }).click({ timeout: 15000 });

    // Connect mock social account to Workspace A
    await gotoApp(page, '/dashboard/social-accounts');
    await page.getByRole('button', { name: 'Connect account' }).first().click();
    await page.getByRole('button', { name: /youtube/i }).click();
    await page.waitForURL('**/dashboard/social-accounts');
    await expect(page.getByText('Mock Tagv Channel')).toBeVisible({ timeout: 15000 });

    // Get Workspace A's ID from active cookie or fetch
    const workspaceIdA = await page.evaluate(async () => {
      const token = localStorage.getItem('splot_access_token');
      const res = await fetch('http://127.0.0.1:4000/api/workspaces', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      return data.workspaces[0].id;
    });

    // Create a draft post in Workspace A
    await gotoApp(page, '/dashboard/content');
    await page.getByRole('button', { name: 'Create New Post' }).click();
    await page.waitForURL('**/dashboard/content/compose');
    await page.getByPlaceholder('Title (optional)').fill(`Post to approve ${unique}`);

    // Select YouTube account
    const accountCard = page.locator('button[type="button"]').filter({ hasText: /youtube/i }).first();
    await accountCard.click({ timeout: 15000 });

    // Attach media so content passes validation before approval (must be video for YouTube Shorts)
    const approvalFileInput = page.locator('input[type="file"]');
    await approvalFileInput.setInputFiles({
      name: 'test.mp4',
      mimeType: 'video/mp4',
      buffer: Buffer.from('0000000866747970', 'hex')
    });
    await expect(page.getByText('test.mp4')).toBeVisible({ timeout: 15000 });

    await page.getByRole('button', { name: 'Save as Draft' }).click();
    await page.waitForURL('**/dashboard/content');

    // Open studio editor via Edit button, then send for approval
    await page.getByRole('button', { name: 'Edit' }).first().click();
    await page.getByRole('button', { name: 'Send for Approval' }).click();
    await expect(page.getByText('Post sent for approval.')).toBeVisible({ timeout: 15000 });

    // Generate shared calendar link in calendar settings
    await gotoApp(page, '/dashboard/calendar');
    await page.getByPlaceholder('Link name').fill('E2E Share');
    await page.getByRole('button', { name: 'Create link' }).click();
    
    // Extract public calendar URL
    const shareLinkLocator = page.locator('a.break-all').first();
    const shareUrl = await shareLinkLocator.getAttribute('href');
    expect(shareUrl).toContain('/public/calendar');

    // Logout User A
    await page.getByTitle('Log out').click();
    await page.waitForURL('**/login');

    // 2. Setup User B
    await gotoApp(page, '/register');
    await page.getByPlaceholder('Jane Doe').fill('User B');
    await page.getByPlaceholder('you@example.com').fill(emailB);
    await page.getByPlaceholder('minimum 8 characters').fill(password);
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForURL('**/dashboard');
    await expect(page.getByPlaceholder('e.g. My Company')).toBeVisible({ timeout: 30000 });
    await page.getByPlaceholder('e.g. My Company').fill(`Workspace B ${unique}`);
    await page.getByRole('button', { name: 'Get Started' }).click();
    await expect(page.getByText('Content Studio').first()).toBeVisible();
    // Dismiss wizard — layout refresh fires after workspace creation, wizard blocks logout button
    await page.getByRole('button', { name: 'Skip' }).click({ timeout: 15000 });

    // 3. Workspace Isolation Negative: Try to access Workspace A's API from User B's session
    const accessStatus = await page.evaluate(async (targetId) => {
      const token = localStorage.getItem('splot_access_token');
      const res = await fetch(`http://127.0.0.1:4000/api/workspaces/${targetId}/members`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      return res.status;
    }, workspaceIdA);
    // Should be 403 Forbidden or 404 Not Found since User B is not a member of Workspace A
    expect([403, 404]).toContain(accessStatus);

    // Logout User B
    await page.getByTitle('Log out').click();
    await page.waitForURL('**/login');

    // 4. Public Calendar Review & Approval Flow
    // Navigate directly to the client share link (no authentication required)
    await page.goto(shareUrl!, { waitUntil: 'domcontentloaded' });
    
    // Verify post is shown under "Waiting for approval"
    await expect(page.getByText(`Post to approve ${unique}`).first()).toBeVisible({ timeout: 15000 });

    // Click "Approve"
    await page.getByRole('button', { name: 'Approve' }).click();
    
    // Verify success message
    await expect(page.getByText('Post approved.')).toBeVisible({ timeout: 10000 });
  });
});
