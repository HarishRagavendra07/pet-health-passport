import { defineConfig } from 'vitest/config';

// Logic tests only. The browser tests in tests/e2e are run by Playwright.
export default defineConfig({ test: { include: ['tests/*.test.ts'] } });
