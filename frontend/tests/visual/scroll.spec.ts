import { expect, test, type Locator, type Page } from '@playwright/test';

/** Les deux largeurs de la maquette, comme pour les captures. */
const VIEWPORTS = [
  { width: 1320, height: 900 },
  { width: 390, height: 844 },
];

/** Ouvre le site de démonstration à une vraie adresse : l'historique est celui du navigateur. */
async function openSite(page: Page, baseURL: string | undefined, address: string) {
  if (baseURL === undefined) throw new Error('baseURL manque dans playwright.config.ts.');
  await page.route('**/*', async (route) => {
    const request = route.request();
    if (new URL(request.url()).origin !== baseURL) return route.abort();
    if (request.resourceType() !== 'document') return route.continue();
    const demo = await route.fetch({ url: `${baseURL}/tests/visual/index.html` });
    const html = (await demo.text()).replace(/src="[^"]*main\.tsx/, 'src="/tests/visual/main.tsx');
    return route.fulfill({ response: demo, body: html });
  });
  await page.goto(address);
}

const height = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

/** Une fois la page posée : deux images affichées après la dernière donnée. */
const settled = (page: Page) =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );

/** Défile comme une molette, et attend que la page y soit. Une police qui arrive la décalerait. */
async function wheelTo(page: Page, y: number) {
  await page.evaluate(() => document.fonts.ready);
  await settled(page);
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, y - (await height(page)));
  await expect.poll(() => height(page)).toBe(y);
}

/** Clique sans que Playwright défile lui-même pour atteindre l'élément. */
const clickInPlace = (target: Locator) =>
  target.first().evaluate((element: HTMLElement) => {
    element.click();
  });
const follow = (page: Page, name: string) =>
  clickInPlace(page.getByRole('main').getByRole('link', { name }));

/** Presque tout en bas, là où une page en chargement est trop courte pour descendre. */
const nearBottom = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    return document.documentElement.scrollHeight - window.innerHeight - 50;
  });

/** Le classement est affiché en entier. */
const leaderboardReady = (page: Page) =>
  expect(page.getByRole('main').getByRole('link', { name: 'Lanterne' }).first()).toBeVisible();
/**
 * Le profil de Lanterne est affiché, son historique aussi. Son titre : le nom de son équipe est
 * aussi au classement.
 */
async function profileReady(page: Page) {
  await expect(page.getByRole('heading', { level: 1, name: 'Lanterne' })).toBeVisible();
  await expect(page.locator('.ak-loading')).toHaveCount(0);
}

/** Du bas du classement au bas d'un profil : Retour puis Avancer y ramènent. */
async function expectHeightsFoundAgain(page: Page, baseURL: string | undefined, address: string) {
  await openSite(page, baseURL, address);
  await leaderboardReady(page);
  const onLeaderboard = await nearBottom(page);
  await wheelTo(page, onLeaderboard);
  await follow(page, 'Lanterne');
  await profileReady(page);
  const onProfile = await nearBottom(page);
  await wheelTo(page, onProfile);

  await page.goBack();
  await leaderboardReady(page);
  await settled(page);

  expect(await height(page)).toBe(onLeaderboard);

  await page.goForward();
  await profileReady(page);
  await settled(page);

  expect(await height(page)).toBe(onProfile);
}

for (const viewport of VIEWPORTS) {
  test.describe(`en ${viewport.width} px`, () => {
    test.use({ viewport });

    for (const [speed, data] of [
      ['tout de suite', ''],
      ['une seconde après', '?data=lente'],
    ] as const) {
      test(`un lien ouvre la page en haut (données ${speed})`, async ({ page, baseURL }) => {
        await openSite(page, baseURL, `/leaderboard${data}`);
        await leaderboardReady(page);
        await wheelTo(page, 300);

        await follow(page, 'Lanterne');
        await profileReady(page);
        await settled(page);

        expect(await height(page)).toBe(0);
      });

      test(`Retour et Avancer retrouvent la hauteur (données ${speed})`, async ({
        page,
        baseURL,
      }) => {
        await expectHeightsFoundAgain(page, baseURL, `/leaderboard${data}`);
      });
    }

    test('Retour et Avancer retrouvent la hauteur, page mesurée pendant qu’elle se remplit', async ({
      page,
      baseURL,
    }) => {
      // Le navigateur mesure la page quand il veut, par exemple si la souris bouge. Ici, à
      // chaque ajout : il décale alors le défilement avant que le site ne se replace.
      await page.addInitScript(() => {
        new MutationObserver(() => document.documentElement.scrollHeight).observe(document, {
          childList: true,
          subtree: true,
        });
      });

      await expectHeightsFoundAgain(page, baseURL, '/leaderboard?data=lente');
    });

    test('qui défile pendant le chargement garde la main après un Retour', async ({
      page,
      baseURL,
    }) => {
      await openSite(page, baseURL, '/leaderboard?data=retenue');
      await leaderboardReady(page);
      await wheelTo(page, await nearBottom(page));
      await follow(page, 'Lanterne');
      await profileReady(page);

      // Le chargement dure jusqu'à ce que le test le termine : une machine lente ne le rate pas.
      await page.evaluate(() => {
        document.documentElement.dataset.holdReads = '';
      });
      await page.goBack();
      await expect(page.locator('.ak-loading')).toBeVisible();
      await wheelTo(page, 40);
      await page.evaluate(() => {
        delete document.documentElement.dataset.holdReads;
        window.dispatchEvent(new Event('release-reads'));
      });
      await leaderboardReady(page);
      await settled(page);

      expect(await height(page)).toBe(40);
    });

    for (const [name, id] of [
      ['Statistiques', 'statistics'],
      ['Trophées', 'trophies'],
    ] as const) {
      test(`choisir l’onglet « ${name} » ne fait pas sauter la page`, async ({ page, baseURL }) => {
        await openSite(page, baseURL, '/player/p-lanterne');
        await profileReady(page);
        await wheelTo(page, 200);

        await clickInPlace(page.getByRole('tab', { name }));
        await expect(page).toHaveURL(new RegExp(`tab=${id}`));
        await settled(page);

        expect(await height(page)).toBe(200);
      });
    }

    for (const [speed, data] of [
      ['tout de suite', ''],
      ['une seconde après', '&data=lente'],
    ] as const) {
      test(`Retour garde la page, le filtre et la position de l’historique (données ${speed})`, async ({
        page,
        baseURL,
      }) => {
        await openSite(page, baseURL, `/player/p-lanterne?type=league&page=2${data}`);
        await profileReady(page);
        const history = page.getByRole('region', { name: 'Historique' });
        const line = history.getByRole('button', { name: /Ligue des Récifs/ }).first();
        await clickInPlace(line);
        const tenPlayers = history.getByRole('table');
        await expect(tenPlayers).toHaveCount(2);
        const onProfile = await nearBottom(page);
        await wheelTo(page, onProfile);

        await clickInPlace(history.getByRole('link', { name: /^Voir / }));
        const target = page.locator('.ev-match', { has: page.locator('[aria-expanded="true"]') });
        await expect(target).toHaveCount(1);
        await settled(page);
        await expect(target).toBeInViewport();

        await page.goBack();
        await profileReady(page);
        await expect(tenPlayers).toHaveCount(2);
        await settled(page);

        await expect(page).toHaveURL(/type=league&page=2/);
        await expect(line).toHaveAttribute('aria-expanded', 'true');
        expect(await height(page)).toBe(onProfile);
      });
    }

    test('Retour retrouve la hauteur même si la page suivante a été rechargée', async ({
      page,
      baseURL,
    }) => {
      await openSite(page, baseURL, '/leaderboard?data=lente');
      await leaderboardReady(page);
      const onLeaderboard = await nearBottom(page);
      await wheelTo(page, onLeaderboard);
      await follow(page, 'Lanterne');
      await profileReady(page);
      // Le mode lent se lit dans l'adresse au chargement : le rechargement doit l'y retrouver.
      await page.evaluate(() => {
        history.replaceState(history.state, '', `${location.pathname}?data=lente`);
      });
      await page.reload();
      await profileReady(page);

      await page.goBack();
      await leaderboardReady(page);
      await settled(page);

      expect(await height(page)).toBe(onLeaderboard);
    });

    test('recharger la page garde la hauteur', async ({ page, baseURL }) => {
      await openSite(page, baseURL, '/leaderboard');
      await leaderboardReady(page);
      await wheelTo(page, 200);

      await page.reload();
      await leaderboardReady(page);

      // Le navigateur s'en charge seul, à quelques pixels près pendant que la page se remplit.
      await expect.poll(async () => Math.abs((await height(page)) - 200)).toBeLessThan(20);
    });
  });
}
