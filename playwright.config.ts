import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run against the PRODUCTION build (what Vercel ships), with
// the Notion proxy mocked. They never touch the real Notion database.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:4319',
    timezoneId: 'America/New_York',
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    // Set PW_CHROMIUM to use an already-installed browser.
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  webServer: {
    command: 'npx vite build --outDir dist-e2e --logLevel error && npx vite preview --outDir dist-e2e --port 4319 --strictPort',
    port: 4319,
    timeout: 120_000,
    reuseExistingServer: false,
    env: { VITE_APP_PASSPHRASE: 'test', VITE_WORKOUT_LOG_DATA_SOURCE_ID: 'test-ds' },
  },
});
