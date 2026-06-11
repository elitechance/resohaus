import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:7020',
    trace: 'on-first-retry',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Worker first; frontend depends on it.
      command: 'lokal cf worker sim --project resohaus --worker-dir ../worker --port 7720',
      url: 'http://127.0.0.1:7720/graphql',
      reuseExistingServer: !process.env.CI,
      timeout: 60000,
      cwd: '..',
    },
    {
      command: 'npx nx serve frontend',
      url: 'http://localhost:7020',
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
      cwd: '..',
    },
  ],
});
