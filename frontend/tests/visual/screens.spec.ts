import { expect, test, type Page } from '@playwright/test';

/** Les pages photographiées, et un texte qui n'apparaît qu'une fois leurs données affichées. */
const PAGES = [
  { name: 'classement', address: '/leaderboard', shows: 'Hauban' },
  { name: 'evenements', address: '/events', shows: 'Ligue des Marées' },
  { name: 'joueurs', address: '/players', shows: 'Hauban' },
  { name: 'profil', address: '/player/p-lanterne', shows: 'Les Phares' },
  { name: 'profil-sans-partie', address: '/player/p-embrun', shows: 'Pas encore classé' },
  { name: 'profil-pseudo-long', address: '/player/p-apprenti', shows: 'Pas encore classé' },
  { name: 'edition', address: '/event/e-1', shows: 'Une soirée inventée, pour les captures.' },
  { name: 'edition-classement', address: '/event/e-1?tab=standings', shows: 'Total' },
  { name: 'edition-ligue', address: '/event/e-2', shows: 'Journée 2' },
  { name: 'edition-a-venir', address: '/event/e-noel', shows: 'Dans 5 jours' },
  { name: 'edition-externe', address: '/event/e-lan', shows: 'Misaine' },
  { name: 'recap', address: '/recap/r-1', shows: 'Misaine' },
  { name: 'comment', address: '/how-it-works', shows: 'La formule est publique' },
  { name: 'admin', address: '/admin', shows: 'Tournoi de printemps' },
  { name: 'connexion', address: '/login', shows: 'Se déconnecter' },
];

/** Les deux largeurs de la maquette (`docs/maquette/screens/`). */
const VIEWPORTS = [
  { name: 'desktop', width: 1320, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

/** Les sites d'images des champions et des rôles : remplacés par une image neutre. */
const IMAGE_HOSTS = ['ddragon.leagueoflegends.com', 'raw.communitydragon.org'];
const NEUTRAL_IMAGE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#556"/></svg>';

/** Coupe le réseau et note tout ce qui ne va pas : une page qui plante, une adresse non prévue. */
async function isolate(page: Page, site: string): Promise<string[]> {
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

for (const viewport of VIEWPORTS) {
  for (const { name, address, shows } of PAGES) {
    test(`la page « ${name} » s’affiche sans erreur ni défilement horizontal, en ${viewport.width} px`, async ({
      page,
      baseURL,
    }) => {
      if (baseURL === undefined) throw new Error('baseURL manque dans playwright.config.ts.');
      const problems = await isolate(page, baseURL);
      await page.setViewportSize(viewport);
      // Un jour fixe : les statuts et les « il y a 2 h » ne changent pas d'une capture à l'autre.
      await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');

      await page.goto(`/tests/visual/index.html?page=${encodeURIComponent(address)}`);
      // `soft` : après un échec, le test continue jusqu'à l'image et la liste des problèmes.
      await expect.soft(page.getByText(shows).first()).toBeVisible();
      await expect.soft(page.getByRole('status'), 'La page charge encore').toHaveCount(0);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);

      await page.screenshot({
        path: `screens/${viewport.name}/${name}.png`,
        fullPage: true,
        animations: 'disabled',
      });
      await expect.soft(page.getByRole('alert'), 'La page affiche une erreur').toHaveCount(0);
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect
        .soft(contentWidth, 'La page défile horizontalement')
        .toBeLessThanOrEqual(viewport.width);
      expect(problems).toEqual([]);
    });
  }
}

test('en 390 px, le classement garde rang, joueur et note quand le reste défile', async ({
  page,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('baseURL manque dans playwright.config.ts.');
  await isolate(page, baseURL);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/tests/visual/index.html?page=${encodeURIComponent('/leaderboard')}`);
  const lastColumn = page.getByRole('columnheader', { name: 'Évol.' });
  await expect(lastColumn).not.toBeInViewport({ ratio: 1 });

  await lastColumn.scrollIntoViewIfNeeded();

  for (const name of ['#', 'Joueur', 'Note', 'Évol.']) {
    await expect(page.getByRole('columnheader', { name })).toBeInViewport({ ratio: 1 });
  }
});

test('en 390 px, un en-tête de tri atteint avec Maj+Tab ne reste pas sous les colonnes fixes', async ({
  page,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('baseURL manque dans playwright.config.ts.');
  await isolate(page, baseURL);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/tests/visual/index.html?page=${encodeURIComponent('/leaderboard')}`);
  await page.getByRole('button', { name: 'Parties' }).focus();
  await page.getByRole('columnheader', { name: 'Évol.' }).scrollIntoViewIfNeeded();

  for (const name of ['KDA', 'WR']) {
    await page.keyboard.press('Shift+Tab');

    const header = page.getByRole('button', { name });
    await expect(header).toBeFocused();
    const fixed = await page.getByRole('columnheader', { name: 'Note' }).boundingBox();
    const box = await header.boundingBox();
    if (fixed === null || box === null) throw new Error('Un en-tête n’est pas affiché.');
    expect(box.x, `${name} est caché`).toBeGreaterThanOrEqual(fixed.x + fixed.width);
  }
});

for (const { name, width, height } of VIEWPORTS) {
  test(`en ${width} px, une finale se déplie au clavier et montre ses manches`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/event/e-1');
    const final = page.locator('.ev-match').last();
    const summary = final.locator('summary');
    // Depuis l'onglet : son contenu, puis la première ligne.
    await page.getByRole('tab', { name: 'Matchs' }).focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.locator('.ev-match summary').first()).toBeFocused();
    await summary.focus();

    await page.keyboard.press('Enter');

    await expect(final.locator('.ev-game')).toHaveCount(3);
    await expect(final.getByRole('link', { name: 'Hauban' }).first()).toBeVisible();
    await expect(summary).toBeFocused();
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth).toBeLessThanOrEqual(width);
    // Les barres suivent la fenêtre : en haut de page, elles ne couvrent pas la finale.
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    await page.setViewportSize({ width, height });
    await page.screenshot({
      path: `screens/${name}/edition-deplie.png`,
      fullPage: true,
      animations: 'disabled',
    });
  });
}

/** Les textes de ces éléments qui ne tiennent pas : coupés par une ellipse, ou en plein mot. */
const brokenTexts = (elements: (HTMLElement | SVGElement)[]) =>
  elements
    .filter((element) => {
      const text = element.firstChild;
      if (!(text instanceof Text)) return false;
      const isWordCut = [...text.data.matchAll(/[^\s-]+/g)].some((word) => {
        const range = document.createRange();
        range.setStart(text, word.index);
        range.setEnd(text, word.index + word[0].length);
        return new Set([...range.getClientRects()].map((box) => Math.round(box.top))).size > 1;
      });
      return isWordCut || element.scrollWidth > element.clientWidth + 1;
    })
    .map((element) => element.textContent);

test('en 320 px, les noms d’équipe et les pseudos des matchs se lisent en entier', async ({
  page,
  baseURL,
}) => {
  await openAt(page, baseURL, 320, '/event/e-1');
  await page.screenshot({ path: 'screens/etroit/edition.png', fullPage: true });
  expect(await page.locator('.ev-side-name').evaluateAll(brokenTexts)).toEqual([]);

  await page.locator('.ev-match summary').last().click();
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });

  await page.screenshot({ path: 'screens/etroit/edition-deplie.png', fullPage: true });
  expect(await page.locator('[open] .ev-perf-name').evaluateAll(brokenTexts)).toEqual([]);
  const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(contentWidth).toBeLessThanOrEqual(320);

  // Une ligue, avec un nom d'équipe très long : il passe à la ligne entre deux mots.
  await openAt(page, baseURL, 320, '/event/e-2');
  await page.screenshot({ path: 'screens/etroit/edition-ligue.png', fullPage: true });
  expect(await page.locator('.ev-side-name').evaluateAll(brokenTexts)).toEqual([]);
});

for (const width of [320, 390]) {
  test(`en ${width} px, le classement de soirée montre le total sans défiler`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/event/e-1?tab=standings');

    await page.screenshot({ path: `screens/etroit/classement-${width}.png`, fullPage: true });
    const table = page.locator('.ev-soiree-scroll');
    const hidden = await table.evaluate((box) => box.scrollWidth - box.clientWidth);
    expect(hidden, 'Le tableau défile sur le côté').toBeLessThanOrEqual(0);
    await expect(page.getByRole('columnheader', { name: 'Total' })).toBeInViewport({ ratio: 1 });
    expect(await page.locator('.ev-team-link').evaluateAll(brokenTexts)).toEqual([]);
  });
}

/** Ouvre une page à cette largeur, une fois son contenu affiché. */
async function openAt(page: Page, site: string | undefined, width: number, address: string) {
  if (site === undefined) throw new Error('baseURL manque dans playwright.config.ts.');
  await isolate(page, site);
  await page.setViewportSize({ width, height: 844 });
  await page.goto(`/tests/visual/index.html?page=${encodeURIComponent(address)}`);
  await expect(page.getByRole('contentinfo')).toBeVisible();
  await expect(page.getByRole('status')).toHaveCount(0);
}

for (const { name, address } of PAGES) {
  test(`en 390 px, la barre du bas ne cache pas la fin de la page « ${name} »`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, 390, address);

    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });

    const bar = await page.getByRole('navigation', { name: 'Navigation mobile' }).boundingBox();
    const lastLink = await page.getByRole('link', { name: 'Twitch' }).last().boundingBox();
    if (bar === null || lastLink === null) throw new Error('Une barre n’est pas affichée.');
    expect(bar.y + bar.height, 'La barre touche le bas de l’écran').toBe(844);
    expect(lastLink.y + lastLink.height).toBeLessThanOrEqual(bar.y);
  });
}

for (const { width, shown, hidden } of [
  { width: 599, shown: 'Navigation mobile', hidden: 'Navigation principale' },
  { width: 600, shown: 'Navigation principale', hidden: 'Navigation mobile' },
]) {
  test(`en ${width} px, seule la « ${shown} » est affichée`, async ({ page, baseURL }) => {
    await openAt(page, baseURL, width, '/leaderboard');

    await expect(page.getByRole('navigation', { name: shown })).toBeVisible();
    await expect(page.getByRole('navigation', { name: hidden })).toHaveCount(0);
    await page.screenshot({ path: `screens/barres/${width}.png` });
  });
}

for (const width of [320, 1320]) {
  test(`en ${width} px, les barres tiennent en anglais`, async ({ page, baseURL }) => {
    await openAt(page, baseURL, width, '/how-it-works');

    await page.getByRole('button', { name: 'Switch to English' }).click();

    await expect(page.getByRole('contentinfo')).toContainText('How it works');
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `screens/barres/anglais-${width}.png`, fullPage: true });
  });
}
