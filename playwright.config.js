import { defineConfig, devices } from '@playwright/test';

// Browser tests intentionally target only the local app. External dependencies
// are replaced by synthetic fixtures; production credentials are unnecessary.
const baseURL = 'http://localhost:8080';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL,
    trace: 'on-first-retry',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm start',
    url: baseURL,
    env: { GEMINI_API_KEY: '', TRANSLATION_API_KEY: '' },
    reuseExistingServer: false,
  },
});
