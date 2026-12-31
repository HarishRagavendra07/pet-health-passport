import { defineConfig } from '@playwright/test';

// Each test starts its own server (see tests/e2e/helpers.ts), after "npm run build".
export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: true,
  fullyParallel: true,
  workers: 2,
  timeout: 90_000,
  expect: { timeout: 30_000 }, // reading a photo can be slow on a busy computer
  use: { locale: 'en-US', timezoneId: 'America/New_York' },
});
