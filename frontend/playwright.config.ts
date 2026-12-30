import { defineConfig } from '@playwright/test';

// Un port à part : `pnpm dev` peut rester ouvert. Deux copies de travail en même temps : un port
// chacune, sinon l'une teste le site de l'autre.
const PORT = Number(process.env.SCREENS_PORT ?? 5210);
const SITE = `http://127.0.0.1:${PORT}`;

/** Les captures des pages et le défilement, sur des données inventées : `pnpm screens`. */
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
    // Le fond Flux devient une image fixe, la même à chaque ouverture : les captures aussi.
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: {
    command: `pnpm exec vite --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `${SITE}/tests/visual/index.html`,
    reuseExistingServer: false,
  },
});
