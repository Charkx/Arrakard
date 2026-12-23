import { expect, test, type Page } from '@playwright/test';

/** Les pages photographiées, et un texte qui n'apparaît qu'une fois leurs données affichées. */
const PAGES = [
  { name: 'classement', address: '/leaderboard', shows: 'Lanterne' },
  { name: 'profil', address: '/player/p-lanterne', shows: 'Les Phares' },
  { name: 'edition', address: '/event/e-1', shows: 'Une soirée inventée, pour les captures.' },
  { name: 'recap', address: '/recap/r-1', shows: 'Misaine' },
  { name: 'admin', address: '/admin', shows: 'Tournoi de printemps' },
];

/** Les deux largeurs de la maquette (`docs/maquette/screens/`). */
const SCREENS = [
  { name: 'desktop', width: 1320, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

/** Les sites d'images des champions et des rôles : remplacés par une image neutre. */
const IMAGE_HOSTS = ['ddragon.leagueoflegends.com', 'raw.communitydragon.org'];
const NEUTRAL_IMAGE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#556"/></svg>';

/** Coupe le réseau et note tout ce qui ne va pas : une page qui plante, une adresse non prévue. */
async function watch(page: Page, site: string): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`La page a planté : ${error.message}`));
  // L'horloge figée change une erreur levée dans un minuteur en simple message de console.
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`Erreur en console : ${message.text()}`);
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(site).origin) return route.continue();
    if (IMAGE_HOSTS.includes(url.hostname)) {
      return route.fulfill({ contentType: 'image/svg+xml', body: NEUTRAL_IMAGE });
    }
    problems.push(`Adresse non prévue : ${url.origin}${url.pathname}`);
    return route.abort();
  });
  return problems;
}

for (const screen of SCREENS) {
  for (const { name, address, shows } of PAGES) {
    test(`${name}, ${screen.name}`, async ({ page, baseURL }) => {
      if (baseURL === undefined) throw new Error('baseURL manque dans playwright.config.ts.');
      const problems = await watch(page, baseURL);
      await page.setViewportSize(screen);
      // Un jour fixe : les statuts et les « il y a 2 h » ne changent pas d'une capture à l'autre.
      await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');

      await page.goto(`/tests/visual/index.html?page=${encodeURIComponent(address)}`);
      await expect(page.getByText(shows).first(), problems.join('\n')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      // L'image d'abord : elle aide à comprendre un échec.
      await page.screenshot({
        path: `screens/${screen.name}/${name}.png`,
        fullPage: true,
        animations: 'disabled',
      });
      expect(problems).toEqual([]);
      await expect(page.getByRole('alert'), 'La page affiche une erreur').toHaveCount(0);
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(screen.width);
    });
  }
}
