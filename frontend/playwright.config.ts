import { defineConfig } from '@playwright/test';

// Un port à part : `pnpm dev` peut rester ouvert.
const SITE = 'http://127.0.0.1:5210';

/** Les captures des pages principales, sur des données inventées : `pnpm screens`. */
export default defineConfig({
  testDir: 'tests/visual',
  outputDir: 'screens/failures',
  fullyParallel: true,
  forbidOnly: process.env.CI !== undefined,
  reporter: 'list',
  use: {
    baseURL: SITE,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
  },
  webServer: {
    command: 'pnpm exec vite --host 127.0.0.1 --port 5210 --strictPort',
    url: `${SITE}/tests/visual/index.html`,
    reuseExistingServer: false,
  },
});
