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

async function registerAndSetup(
  page: Page,
  name: string,
  email: string,
  password: string,
  workspaceName: string,
): Promise<void> {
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

// Creates an additional workspace owned by the CURRENT user via the API and
// returns its id. Agency linking requires the caller to own BOTH the agency and
// the client workspace (IDOR-safe), so the client is created under the same user.
async function createWorkspaceViaApi(page: Page, name: string): Promise<string> {
  return page.evaluate(async (wsName) => {
    const token = localStorage.getItem('splot_access_token');
    const res = await fetch('http://127.0.0.1:4000/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: wsName, defaultTimezone: 'Europe/Brussels' }),
    });
    if (!res.ok) throw new Error(`create workspace failed: ${res.status}`);
    const data = (await res.json()) as { workspace: { id: string } };
    return data.workspace.id;
  }, name);
}

test.describe('Agency panel', () => {
  test.setTimeout(90000);

  test('link a client workspace and verify it appears in the agency panel', async ({ page }) => {
    const unique = Date.now();
    const password = 'AgencyTest123!';
    const emailA = `e2e-agency-a-${unique}@example.com`;

    // One user owns BOTH workspaces: linking requires ownership of the agency AND
    // the client workspace (IDOR-safe), so create the client under the same account.
    await registerAndSetup(page, 'Agency User', emailA, password, `Agency Workspace ${unique}`);
    const workspaceBId = await createWorkspaceViaApi(page, `Client Workspace ${unique}`);

    // Navigate to agency panel
    await gotoApp(page, '/dashboard/agency');
    await expect(page.getByRole('heading', { name: 'Agency panel' })).toBeVisible({ timeout: 15000 });

    // Initially no managed workspaces
    await expect(page.getByText('No managed workspaces.')).toBeVisible({ timeout: 10000 });

    // Enter workspace B's ID and link it
    await page.getByPlaceholder('Client workspace ID (UUID)').fill(workspaceBId);
    await page.getByRole('button', { name: 'Link' }).click();

    // Workspace B should now appear in the managed workspaces list
    await expect(page.getByText(`Client Workspace ${unique}`).first()).toBeVisible({ timeout: 15000 });

    // Billing mode should default to "Per workspace"
    await expect(page.getByRole('button', { name: 'Per workspace' })).toBeVisible({ timeout: 10000 });

    // Toggle billing mode to Pooled
    await page.getByRole('button', { name: 'Per workspace' }).click();
    await expect(page.getByRole('button', { name: 'Pooled' })).toBeVisible({ timeout: 10000 });

    // Unlink the client workspace — confirm in the in-app modal
    await page.getByRole('button', { name: 'Unlink' }).click();
    await page.getByRole('button', { name: 'Confirm' }).click();

    // Managed workspaces list should be empty again
    await expect(page.getByText('No managed workspaces.')).toBeVisible({ timeout: 30000 });
  });

  test('billing summary appears after linking a client workspace', async ({ page }) => {
    const unique = Date.now() + 1;
    const password = 'AgencyBilling123!';
    const emailA = `e2e-billing-a-${unique}@example.com`;

    // Same user owns the agency + client workspace (IDOR-safe linking).
    await registerAndSetup(page, 'Billing Agency', emailA, password, `Billing Agency WS ${unique}`);
    const workspaceBId = await createWorkspaceViaApi(page, `Billing Client WS ${unique}`);

    await gotoApp(page, '/dashboard/agency');

    // Link client
    await page.getByPlaceholder('Client workspace ID (UUID)').fill(workspaceBId);
    await page.getByRole('button', { name: 'Link' }).click();
    await expect(page.getByText(`Billing Client WS ${unique}`).first()).toBeVisible({ timeout: 15000 });

    // Billing summary section should appear
    await expect(page.getByText('Usage summary')).toBeVisible({ timeout: 10000 });
    // Both workspaces appear in the summary (agency + client)
    await expect(page.getByText(`Billing Agency WS ${unique}`).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(`Billing Client WS ${unique}`).first()).toBeVisible({ timeout: 10000 });
  });
});
