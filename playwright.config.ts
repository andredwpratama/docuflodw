import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  // More would slow the laptop down more than it saves.
  workers: 2,
  fullyParallel: true,
  timeout: 30_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5182',
    viewport: { width: 1440, height: 900 },
    // The design shows the reset at 07:00, which is 00:00 UTC in UTC+7.
    timezoneId: 'Asia/Jakarta',
    locale: 'en-GB',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run db:migrate:local && npm run dev',
    url: 'http://localhost:5182/api/health',
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
