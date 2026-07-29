import { existsSync } from 'fs';
import { defineConfig, devices } from '@playwright/test';

const chromiumPath = process.env.PLAYWRIGHT_CHROMIUM_PATH || '/opt/pw-browsers/chromium';
const useBundledChromium = existsSync(chromiumPath);

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000',
    trace: 'retain-on-failure',
    serviceWorkers: 'block',
    // Pin the UI language so text assertions are deterministic. The app negotiates
    // the locale from Accept-Language (en-US → 'en') on first visit.
    locale: 'en-US',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(useBundledChromium ? { launchOptions: { executablePath: chromiumPath } } : {}),
      },
    },
  ],
});
