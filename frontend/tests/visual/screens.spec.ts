import { expect, test, type Locator, type Page } from '@playwright/test';
import { DICTIONARY } from '../../src/shared/i18n/dictionary.ts';
import { accessibilityProblems } from './accessibility.ts';

/** Les pages photographiées, et un texte qui n'apparaît qu'une fois leurs données affichées. */
const PAGES: readonly {
  readonly name: string;
  readonly address: string;
  readonly shows: string;
  /** Le compte connecté (`DEMO_ACCOUNTS`) ; sans lui, un visiteur. */
  readonly account?: string;
}[] = [
  { name: 'accueil', address: '/', shows: 'S’inscrire avec Discord' },
  { name: 'accueil-connecte', address: '/', shows: 'Annuler mon inscription', account: 'inscrit' },
  { name: 'accueil-non-inscrit', address: '/', shows: 'S’inscrire', account: 'carte' },
  {
    name: 'accueil-sans-inscription',
    address: '/?home=sans-inscription',
    shows: 'Tournoi de Noël',
  },
  { name: 'accueil-jour-j', address: '/?home=jour-j', shows: 'Dans 50 minutes' },
  { name: 'accueil-aucun-evenement', address: '/?home=aucun-evenement', shows: 'Aucun événement' },
  { name: 'accueil-saison-sans-match', address: '/?home=saison-sans-match', shows: 'Ensuite' },
  { name: 'accueil-deux-classes', address: '/?home=deux-classes', shows: 'Ensuite' },
  { name: 'accueil-sans-recap', address: '/?home=sans-recap', shows: 'Ensuite' },
  { name: 'accueil-recap-journee', address: '/?home=recap-journee', shows: 'Qui monte' },
  {
    name: 'accueil-recap-noms-longs',
    address: '/?home=recap-noms-longs',
    shows: 'Aucune note ne monte',
  },
  {
    name: 'accueil-premiere-soiree',
    address: '/?home=premiere-soiree',
    shows: '19 autres joueurs',
  },
  { name: 'accueil-en-direct', address: '/?home=en-direct', shows: 'Regarder sur Twitch' },
  { name: 'evenements', address: '/events', shows: 'Ligue des Marées' },
  { name: 'joueurs', address: '/players', shows: 'Hauban' },
  { name: 'saison', address: '/seasons', shows: 'Connecte-toi pour voir ton bilan' },
  { name: 'saison-cartes', address: '/seasons?view=cards', shows: 'Connecte-toi pour voir ton' },
  { name: 'saison-terminee', address: '/seasons/s-2', shows: 'Le classement final' },
  { name: 'saison-debut', address: '/seasons/s-4', shows: 'Le classement s’ouvre après' },
  {
    name: 'saison-connecte',
    address: '/seasons',
    shows: 'Ta meilleure édition : ArrakIn House #5 (+14)',
    account: 'carte',
  },
  {
    name: 'saison-sans-bilan',
    address: '/seasons',
    shows: 'Tu n’as pas encore de bilan',
    account: 'mousse',
  },
  {
    name: 'saison-sans-carte',
    address: '/seasons',
    shows: 'Un admin peut lier ta carte.',
    account: 'sans-carte',
  },
  { name: 'notes-de-patch', address: '/patch-notes', shows: 'Les joueurs les plus touchés' },
  { name: 'profil', address: '/player/p-lanterne', shows: 'Trois saisons, ' },
  {
    name: 'profil-saison',
    address: '/player/p-lanterne?season=s-2',
    shows: 'L’année du titre',
  },
  // Un ancien lien vers un onglet ouvre la page.
  { name: 'profil-trophees', address: '/player/p-lanterne?tab=trophies', shows: 'Bourreau' },
  {
    name: 'profil-trophees-aucun',
    address: '/player/p-embrun',
    shows: 'Aucun badge pour l’instant',
  },
  {
    name: 'profil-trophees-indisponibles',
    address: '/player/p-vigie',
    shows: 'Les trophées ne sont pas disponibles',
  },
  {
    name: 'profil-historique-filtre',
    address: '/player/p-lanterne?type=league&champion=Ashe',
    shows: 'Ligue des Marées',
  },
  { name: 'profil-entre-saisons', address: '/player/p-vigie', shows: 'Une saison, ' },
  { name: 'profil-sans-partie', address: '/player/p-embrun', shows: 'Pas encore de partie' },
  { name: 'profil-hors-saison', address: '/player/p-corsaire', shows: '2 événements, un titre' },
  { name: 'profil-pseudo-long', address: '/player/p-apprenti', shows: 'Voir le calcul' },
  {
    name: 'comparer',
    address: '/compare?a=p-lanterne&b=p-vigie',
    shows: '7 parties',
  },
  { name: 'equipe', address: '/team/t-PHA', shows: 'Matchs à venir' },
  { name: 'equipe-archivee', address: '/team/t-archivee', shows: 'Équipe archivée' },
  { name: 'equipe-vide', address: '/team/t-vide', shows: 'Aucun titulaire' },
  {
    name: 'fiche-match',
    address: '/event/e-2/sheet/t-PHA/t-MAR',
    shows: 'compte déjà 1 titre de MVP de soirée',
  },
  {
    name: 'fiche-match-incomplete',
    address: '/event/e-2/sheet/t-GGL/t-MAR',
    shows: 'Elles ne se sont jamais affrontées.',
  },
  {
    name: 'fiche-match-debut-de-saison',
    address: '/event/e-2/sheet/t-PHA/t-GGL',
    shows: 'Pas encore de chiffre à citer',
  },
  {
    name: 'fiche-match-notes-illisibles',
    address: '/event/e-2/sheet/t-MAR/t-PHA',
    shows: 'Les notes n’ont pas pu être chargées.',
  },
  { name: 'edition', address: '/event/e-1', shows: 'Une soirée inventée, pour les captures.' },
  {
    name: 'edition-tournoi',
    address: '/event/e-automne',
    shows: 'Récap 3 sur 3 · 25 octobre',
  },
  {
    name: 'edition-recap-precedent',
    address: '/event/e-automne?recap=r-automne-1',
    shows: 'Récap suivant',
  },
  {
    name: 'edition-premiere-soiree',
    address: '/event/e-premiere',
    shows: '20 autres joueurs',
  },
  { name: 'edition-ligue', address: '/event/e-2', shows: 'Prochains matchs' },
  { name: 'edition-ligue-finie', address: '/event/e-finie', shows: 'La phase de ligue' },
  { name: 'edition-ligue-neuve', address: '/event/e-ligue-neuve', shows: 'Vent du Sud' },
  { name: 'edition-sans-vainqueur', address: '/event/e-sans-vainqueur', shows: 'Terminée' },
  {
    name: 'edition-hors-saison',
    address: '/event/e-hors-saison',
    shows: 'l’équipe championne',
  },
  {
    name: 'edition-champion-archive',
    address: '/event/e-champion-archive',
    shows: 'l’équipe championne',
  },
  {
    name: 'edition-cartes-illisibles',
    address: '/event/e-cartes-illisibles',
    shows: 'Les notes n’ont pas pu être chargées.',
  },
  { name: 'edition-a-venir', address: '/event/e-noel', shows: 'Dans 5 jours' },
  { name: 'inscription-visiteur', address: '/event/e-ih', shows: 'S’inscrire avec Discord' },
  {
    name: 'inscription-inscrit',
    address: '/event/e-ih',
    shows: 'Tu es inscrit · Jungle',
    account: 'inscrit',
  },
  {
    name: 'inscription-sans-carte',
    address: '/event/e-ih',
    shows: 'Tu n’as pas encore de carte',
    account: 'sans-carte',
  },
  {
    name: 'inscription-hors-discord',
    address: '/event/e-ih',
    shows: 'Rejoindre le Discord',
    account: 'hors-discord',
  },
  { name: 'inscription-pleine', address: '/event/e-pleine', shows: 'Complet', account: 'carte' },
  { name: 'inscription-pleine-visiteur', address: '/event/e-pleine', shows: 'Déjà inscrit ?' },
  { name: 'inscription-jour-j', address: '/event/e-soir', shows: 'Inscrits · 12 / 40' },
  { name: 'edition-externe', address: '/event/e-lan', shows: 'Misaine' },
  { name: 'comment', address: '/how-it-works', shows: 'La formule est publique' },
  {
    name: 'admin-creer',
    address: '/admin/editions/new',
    shows:
      'Le site de l’événement. Une fois les matchs publiés, ou l’événement externe terminé, mets la vidéo Twitch ou YouTube : la page propose alors de la revoir.',
    account: 'carte',
  },
  { name: 'admin', address: '/admin', shows: 'Tournoi de printemps', account: 'carte' },
  {
    name: 'admin-inscrits',
    address: '/admin/editions/e-ih',
    shows: 'Inscrits · 12 / 20',
    account: 'carte',
  },
  {
    name: 'admin-inscrits-aucun',
    address: '/admin/editions/e-vide',
    shows: 'Personne n’est encore inscrit.',
    account: 'carte',
  },
  {
    name: 'admin-inscrits-apres-resultats',
    address: '/admin/editions/e-jouee',
    shows: 'Cette liste ne se modifie plus',
    account: 'carte',
  },
  {
    name: 'admin-mvp',
    address: '/admin/editions/e-ligue',
    shows: 'Sa saison est clôturée',
    account: 'carte',
  },
  {
    name: 'admin-saisie-match',
    address: '/admin/editions/e-ligue/match',
    shows: 'Tout vider',
    account: 'carte',
  },
  {
    name: 'admin-saisie-serie',
    address: '/admin/editions/e-series/match',
    shows: 'Manche 2 de la série déjà commencée',
    account: 'carte',
  },
  {
    name: 'admin-matchs-a-venir',
    address: '/admin/editions/e-2',
    shows: 'Publics dès leur saisie',
    account: 'carte',
  },
  { name: 'admin-equipes', address: '/admin/teams', shows: 'Couleur de l’écu', account: 'carte' },
  {
    name: 'admin-profils',
    address: '/admin/profiles',
    shows: 'Renommer un joueur',
    account: 'carte',
  },
  { name: 'admin-chaines', address: '/admin/channels', shows: 'phares_tv', account: 'carte' },
  {
    name: 'admin-chaines-aucune',
    address: '/admin/channels?drafts=sans-chaine',
    shows: 'Aucune chaîne suivie',
    account: 'carte',
  },
  { name: 'connexion', address: '/login', shows: 'Se déconnecter', account: 'carte' },
  { name: 'connexion-visiteur', address: '/login', shows: 'Se connecter avec Discord' },
  { name: 'page-introuvable', address: '/une-page-de-la-v1', shows: 'Page introuvable' },
];

/** L'adresse d'une page du site de démonstration. */
const demoUrl = (address: string, account = '') =>
  `/tests/visual/index.html?${new URLSearchParams({ page: address, account }).toString()}`;

/** Les deux largeurs de la maquette (`docs/maquette/screens/`). */
const VIEWPORTS = [
  { name: 'desktop', width: 1320, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

/** Le site d'images des champions : remplacé par une image neutre. */
const IMAGE_HOSTS = ['ddragon.leagueoflegends.com'];
const NEUTRAL_IMAGE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#556"/></svg>';

/** Coupe le réseau et note tout ce qui ne va pas : une page qui plante, une adresse non prévue. */
async function isolate(page: Page, site: string, image = NEUTRAL_IMAGE): Promise<string[]> {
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
      return route.fulfill({ contentType: 'image/svg+xml', body: image });
    }
    problems.push(`Adresse non prévue : ${url.origin}${url.pathname}`);
    return route.abort();
  });
  return problems;
}

for (const viewport of VIEWPORTS) {
  for (const { name, address, shows, account } of PAGES) {
    test(`la page « ${name} » s’affiche sans erreur ni défilement horizontal, en ${viewport.width} px`, async ({
      page,
      baseURL,
    }) => {
      if (baseURL === undefined) throw new Error('baseURL manque dans playwright.config.ts.');
      const problems = await isolate(page, baseURL);
      await page.setViewportSize(viewport);
      // Un jour fixe : les statuts et les « il y a 2 h » ne changent pas d'une capture à l'autre.
      await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');

      await page.goto(demoUrl(address, account));
      // `soft` : après un échec, le test continue jusqu'à l'image et la liste des problèmes.
      await expect.soft(page.getByText(shows).first()).toBeVisible();
      await expect.soft(page.getByRole('status'), 'La page charge encore').toHaveCount(0);
      await expect
        .soft(page.locator('.ak-loading'), 'Une partie de la page charge encore')
        .toHaveCount(0);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      await waitForFlux(page);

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
      expect.soft(await accessibilityProblems(page), 'Accessibilité').toEqual([]);
      expect(problems).toEqual([]);
    });
  }
}

/**
 * Les pages en attente ou en panne (#122), voulues ici et nulle part ailleurs : les
 * contrôles des autres pages refusent toujours un « Chargement… » ou une erreur.
 */
const STATES: readonly {
  readonly name: string;
  readonly address: string;
  /** `attente` : la page charge ; `panne` : elle dit l'échec ; sinon, un texte attendu. */
  readonly state: 'attente' | 'panne' | { readonly shows: string };
  readonly account?: string;
  /** Ce que la base répond, si ce n'est pas `state` qui le dit. */
  readonly data?: string;
}[] = [
  ...(['attente', 'panne'] as const).flatMap((state) => [
    { name: `accueil-${state}`, address: '/', state },
    { name: `joueurs-${state}`, address: '/players', state },
    { name: `saison-${state}`, address: '/seasons', state },
    { name: `notes-de-patch-${state}`, address: '/patch-notes', state },
    { name: `profil-${state}`, address: '/player/p-lanterne', state },
    { name: `comparer-${state}`, address: '/compare?a=p-lanterne&b=p-vigie', state },
    { name: `evenements-${state}`, address: '/events', state },
    { name: `edition-${state}`, address: '/event/e-1', state },
    { name: `fiche-match-${state}`, address: '/event/e-2/sheet/t-PHA/t-MAR', state },
    { name: `recap-${state}`, address: '/recap/r-1', state },
    { name: `connexion-${state}`, address: '/login', state, account: `compte-en-${state}` },
    { name: `admin-${state}`, address: `/admin?drafts=${state}`, state, account: 'carte' },
  ]),
  {
    name: 'joueur-introuvable',
    address: '/player/inconnu',
    state: { shows: 'Joueur introuvable' },
  },
  // Le pseudo le plus long, sans équipe, face à un joueur jamais noté.
  {
    name: 'comparer-peu-de-donnees',
    address: '/compare?a=p-apprenti&b=p-embrun',
    state: { shows: 'Pas encore noté' },
  },
  {
    name: 'comparer-introuvable',
    address: '/compare?a=p-lanterne&b=inconnu',
    state: { shows: 'Joueur introuvable' },
  },
  {
    name: 'notes-de-patch-aucune',
    address: '/patch-notes',
    state: { shows: 'Aucune note de patch' },
    data: 'sans-note-de-patch',
  },
  {
    name: 'saison-bilan-panne',
    address: '/seasons',
    state: { shows: 'Le reste de ton bilan n’est pas disponible' },
    account: 'carte',
    data: 'bilan-panne',
  },
  {
    name: 'inscrits-attente',
    address: '/event/e-ih',
    state: { shows: 'Inscrits' },
    data: 'inscrits-attente',
  },
  { name: 'inscrits-panne', address: '/event/e-ih', state: 'panne', data: 'inscrits-panne' },
];

for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  for (const { name, address, state, account, data } of STATES) {
    test(`en ${width} px, la page « ${name} » garde son titre et tient`, async ({
      page,
      baseURL,
    }) => {
      if (baseURL === undefined) throw new Error('baseURL manque dans playwright.config.ts.');
      const problems = await isolate(page, baseURL);
      await page.setViewportSize({ width, height: 844 });
      await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
      await page.goto(
        `${demoUrl(address, account)}&data=${data ?? (typeof state === 'string' ? state : '')}`,
      );

      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByRole('status')).toHaveCount(state === 'attente' ? 1 : 0);
      await expect(page.getByRole('alert')).toHaveCount(state === 'panne' ? 1 : 0);
      if (state === 'panne') {
        const retry = page.getByRole('button', { name: 'Réessayer' });
        expect((await retry.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      }
      if (typeof state !== 'string') await expect(page.getByText(state.shows)).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await waitForFlux(page);
      await page.screenshot({
        path: `screens/${folder}/${name}.png`,
        fullPage: true,
        animations: 'disabled',
      });
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
      expect(await accessibilityProblems(page), 'Accessibilité').toEqual([]);
      expect(problems).toEqual([]);
    });
  }

  for (const [name, address] of [
    ['joueurs', '/players'],
    ['saison', '/seasons'],
    ['notes de patch', '/patch-notes'],
    ['profil', '/player/p-lanterne'],
    ['comparer', '/compare?a=p-lanterne&b=p-vigie'],
    ['evenements', '/events'],
    ['edition', '/event/e-1'],
  ] as const) {
    test(`en ${width} px, le titre de « ${name} » ne bouge pas quand le contenu arrive`, async ({
      page,
      baseURL,
    }) => {
      const top = () => layoutTop(page.getByRole('heading', { level: 1 }));
      await openAt(page, baseURL, width, address);
      const ready = await top();

      await page.goto(`${demoUrl(address)}&data=attente`);
      await expect(page.locator('.ak-loading')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      expect(ready).toBeGreaterThan(0);
      expect(Math.abs((await top()) - ready)).toBeLessThanOrEqual(1);
    });
  }
}

for (const [width, folder] of [
  [1320, 'desktop'],
  [448, 'etroit'],
] as const) {
  test(`en ${width} px, le lecteur Twitch ne se charge qu’au clic, à la taille demandée`, async ({
    page,
    baseURL,
  }) => {
    if (baseURL === undefined) throw new Error('baseURL manque dans playwright.config.ts.');
    const problems = await isolate(page, baseURL);
    // Un faux lecteur : le vrai Twitch n'est jamais appelé.
    const asked: string[] = [];
    await page.route('https://player.twitch.tv/**', (route) => {
      asked.push(route.request().url());
      return route.fulfill({
        contentType: 'text/html',
        body: '<body style="margin:0;background:#18181b">',
      });
    });
    await page.setViewportSize({ width, height: 900 });
    await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
    await page.goto(demoUrl('/?home=en-direct'));
    const launch = page.getByRole('button', { name: 'Lancer la vidéo' });
    await expect(launch).toBeVisible();
    await page.waitForLoadState('networkidle');
    const still = await page.locator('.home-live-video').boundingBox();
    expect(asked, 'Twitch est appelé avant le clic').toEqual([]);

    await launch.click();

    const player = page.locator('iframe[title="Lecteur Twitch de phares_tv"]');
    await expect(player).toBeFocused();
    await expect
      .poll(() => asked)
      .toEqual(['https://player.twitch.tv/?channel=phares_tv&parent=127.0.0.1&muted=true']);
    const box = await player.boundingBox();
    expect(box, 'La page bouge au clic').toEqual(still);
    expect(box?.width).toBeGreaterThanOrEqual(400);
    expect(box?.height).toBeGreaterThanOrEqual(300);
    await page.evaluate(() => document.fonts.ready);
    await waitForFlux(page);
    await page.screenshot({
      path: `screens/${folder}/accueil-en-direct-video.png`,
      fullPage: true,
      animations: 'disabled',
    });
    expect(problems).toEqual([]);
  });
}

test('en 390 px, le direct ne propose que « Regarder sur Twitch »', async ({ page, baseURL }) => {
  await openAt(page, baseURL, 390, '/?home=en-direct');

  await expect(page.getByRole('link', { name: 'Regarder sur Twitch' })).toBeVisible();
  await expect(page.locator('.home-live-video')).toHaveCount(0);
});

test('en 390 px, le classement garde rang, joueur et note quand le reste défile', async ({
  page,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('baseURL manque dans playwright.config.ts.');
  await isolate(page, baseURL);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(demoUrl('/seasons'));
  await clickOn(page, 'Toutes les colonnes');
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
  await page.goto(demoUrl('/seasons'));
  await clickOn(page, 'Toutes les colonnes');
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

for (const width of [320, 390]) {
  test(`en ${width} px, le classement montre l’essentiel sans défiler`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/seasons', 'carte');
    // Le pire cas : un pseudo sans espace, sur la ligne qui porte aussi « Toi ».
    await page.locator('.lb-mine .lb-name').evaluate((name) => {
      name.textContent = 'Apprentitimonierdugrandlarge';
    });
    const table = page.locator('.lb-scroll');
    const hidden = () => table.evaluate((box) => box.scrollWidth - box.clientWidth);

    expect(await hidden(), 'Le tableau défile sur le côté').toBeLessThanOrEqual(0);
    await expect(page.getByRole('columnheader')).toHaveText(['#', 'Joueur', 'Note', 'Évol.']);
    const cut = await page
      .locator('.lb-table :is(.ak-player-name, .lb-sub, td)')
      .evaluateAll((all) =>
        all.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
      );
    expect(cut, 'Un texte est coupé').toEqual([]);
    await page.screenshot({
      path: `screens/etroit/classement-essentiel-${width}.png`,
      fullPage: true,
    });
  });

  test(`en ${width} px, un bouton montre toutes les colonnes du classement`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/seasons', 'carte');

    await clickOn(page, 'Toutes les colonnes');

    await expect(page.getByRole('columnheader')).toHaveCount(8);
    for (const name of ['WR', 'KDA', 'Parties', 'Forme', 'Évol.']) {
      const header = page.getByRole('columnheader', { name });
      await header.scrollIntoViewIfNeeded();
      await expect(header).toBeInViewport({ ratio: 1 });
      const onTop = await header.evaluate((cell) => {
        const { x, y, width: size, height } = cell.getBoundingClientRect();
        return cell.contains(document.elementFromPoint(x + size / 2, y + height / 2));
      });
      expect(onTop, `${name} est sous une colonne fixe`).toBe(true);
    }
    await page.screenshot({
      path: `screens/etroit/classement-colonnes-${width}.png`,
      fullPage: true,
    });
  });
}

for (const { name, width } of VIEWPORTS) {
  test(`en ${width} px, « Ma place » amène au clavier à une ligne qu’aucune barre ne cache`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/seasons', 'carte');
    // Une fenêtre basse : la ligne est hors de l'écran au départ.
    await page.setViewportSize({ width, height: 420 });
    const link = page.getByRole('link', { name: 'Ma place' });
    await link.focus();

    await page.keyboard.press('Enter');

    await expect(page.locator('.lb-mine .lb-name')).toBeFocused();
    expect(await page.evaluate(focusedStop)).toBeNull();
    await page.screenshot({ path: `screens/${name}/classement-ma-place.png` });
  });
}

for (const { name, width, height } of VIEWPORTS) {
  test(`en ${width} px, une finale se déplie au clavier et montre ses manches`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/event/e-1');
    // La plus récente d'abord : la finale ouvre la liste.
    const final = page.locator('.ak-series').first();
    const toggle = final.locator('.ak-series-toggle');
    await toggle.focus();

    await page.keyboard.press('Enter');

    await expect(final.locator('.ak-series-game')).toHaveCount(3);
    await expect(final.getByRole('link', { name: 'Hauban' }).first()).toBeVisible();
    await expect(toggle).toBeFocused();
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

for (const [name, width] of [
  ['desktop', 1320],
  ['mobile', 390],
  ['etroit', 320],
] as const) {
  test(`en ${width} px, une série s’ouvre, et l’admin en change le format`, async ({
    page,
    baseURL,
  }) => {
    const shoot = async (file: string) => {
      await page.screenshot({ path: `screens/${name}/${file}.png`, fullPage: true });
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
    };
    await openAt(page, baseURL, width, '/event/e-series');
    const series = page.locator('.ak-series').first();
    await series.locator('.ak-series-toggle').press('Enter');
    await expect(series.locator('.ak-series-game')).toHaveCount(3);
    await shoot('edition-serie-ouverte');

    await openAt(page, baseURL, width, '/admin/editions/e-series', 'carte');
    await page.getByRole('button', { name: /^Changer la série/ }).click();
    await expect(page.locator('.admin-series-form')).toBeVisible();
    await shoot('admin-serie-correction');
  });
}

for (const { width } of VIEWPORTS) {
  test(`en ${width} px, une équipe s’ouvre d’un clic sans gêner la ligne ou la carte autour`, async ({
    page,
    baseURL,
  }) => {
    const main = page.getByRole('main');
    const opens = async (address: string, click: () => Promise<void>, title: string) => {
      await openAt(page, baseURL, width, address);
      await click();
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    };
    const team = main.getByRole('link', { name: 'PHA', exact: true }).first();
    const teamInSeries = main.locator('.ak-series').getByRole('link', { name: 'PHA', exact: true });

    // Un match de ligue : son score déplie la ligne, une équipe ouvre sa page.
    await openAt(page, baseURL, width, '/event/e-2');
    const match = main.locator('.ak-series').last();
    await match.scrollIntoViewIfNeeded();
    const score = await match.locator('.ak-score').boundingBox();
    if (score === null) throw new Error('Le score n’est pas affiché.');
    await page.mouse.click(score.x + score.width / 2, score.y + score.height / 2);
    await expect(match.locator('.ak-series-game')).toBeVisible();
    await page.keyboard.press('Space');
    await expect(match.locator('.ak-series-game')).toBeHidden();
    await page.keyboard.press('Tab');
    await expect(match.getByRole('link', { name: 'PHA', exact: true })).toBeFocused();
    await opens('/event/e-2', () => teamInSeries.first().click(), 'Les Phares');

    await opens('/seasons', () => team.click(), 'Les Phares');
    const card = main.getByRole('link', { name: 'Voir le profil de Lanterne' });
    await opens('/players', () => card.click(), 'Lanterne');
  });
}

/** Les textes de ces éléments qui ne tiennent pas : coupés par une ellipse, ou en plein mot. */
const brokenTexts = (elements: (HTMLElement | SVGElement)[]) =>
  elements
    .filter((element) => {
      if (element.scrollWidth > element.clientWidth + 1) return true;
      const text = element.firstChild;
      if (!(text instanceof Text)) return false;
      return [...text.data.matchAll(/[^\s-]+/g)].some((word) => {
        const range = document.createRange();
        range.setStart(text, word.index);
        range.setEnd(text, word.index + word[0].length);
        return new Set([...range.getClientRects()].map((box) => Math.round(box.top))).size > 1;
      });
    })
    .map((element) => element.textContent);

test('en 320 px, les noms d’équipe et les pseudos des matchs se lisent en entier', async ({
  page,
  baseURL,
}) => {
  await openAt(page, baseURL, 320, '/event/e-1');
  await page.screenshot({ path: 'screens/etroit/edition.png', fullPage: true });
  expect(await page.locator('.ak-side-name .ak-team-link').evaluateAll(brokenTexts)).toEqual([]);

  await page.locator('.ak-series-toggle').first().click();
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });

  await page.screenshot({ path: 'screens/etroit/edition-deplie.png', fullPage: true });
  expect(
    await page.locator('.ak-game-player .ak-player-name:visible').evaluateAll(brokenTexts),
  ).toEqual([]);
  // L'image du champion garde sa taille, à côté d'un pseudo qui prend la place.
  const champion = await page.locator('.ak-game-side .ak-champion:visible').first().boundingBox();
  expect(champion?.width).toBe(26);
  const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(contentWidth).toBeLessThanOrEqual(320);

  // Une ligue, avec un nom d'équipe très long : il passe à la ligne entre deux mots.
  await openAt(page, baseURL, 320, '/event/e-2');
  await page.screenshot({ path: 'screens/etroit/edition-ligue.png', fullPage: true });
  expect(await page.locator('.ak-side-name .ak-team-link').evaluateAll(brokenTexts)).toEqual([]);
});

for (const { name, address, account } of PAGES.filter((page) => page.name.startsWith('accueil'))) {
  test(`en 320 px, la page « ${name} » et les quatre liens de la barre du bas tiennent`, async ({
    page,
    baseURL,
  }) => {
    await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
    await openAt(page, baseURL, 320, address, account);
    await expect(page.locator('.reg-panel[aria-busy]')).toHaveCount(0);

    await page.screenshot({ path: `screens/etroit/${name}.png`, fullPage: true });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(320);
    const links = page.locator('.bottom-bar a');
    expect(await links.count()).toBe(4);
    expect(await links.evaluateAll(brokenTexts)).toEqual([]);
    for (const link of await links.all()) await expect(link).toBeInViewport({ ratio: 1 });
  });
}

for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, le choix du rôle s’ouvre sous le bouton et tient`, async ({
    page,
    baseURL,
  }) => {
    await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
    await openAt(page, baseURL, width, '/event/e-ih', 'carte');
    await page.getByRole('button', { name: 'S’inscrire' }).click();
    await page.getByRole('radio', { name: 'Jungle' }).check();

    await expect(page.getByRole('button', { name: 'Confirmer' })).toBeEnabled();
    for (const choice of await page.locator('.reg-role, .reg-panel .ak-button').all()) {
      expect((await choice.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `screens/${folder}/inscription-choix.png`, fullPage: true });
  });
}

for (const [name, address, account] of [
  ['visiteur', '/event/e-ih', undefined],
  ['inscrit', '/event/e-ih', 'inscrit'],
  ['hors-discord', '/event/e-ih', 'hors-discord'],
  ['pleine', '/event/e-pleine', 'carte'],
  ['pleine-visiteur', '/event/e-pleine', undefined],
  ['jour-j', '/event/e-soir', undefined],
] as const) {
  test(`en 320 px, l’inscription tient (${name})`, async ({ page, baseURL }) => {
    await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
    await openAt(page, baseURL, 320, address, account);
    await expect(page.locator('.ev-registered')).toBeVisible();
    await expect(page.locator('.reg-panel[aria-busy]')).toHaveCount(0);

    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth).toBeLessThanOrEqual(320);
    await page.screenshot({ path: `screens/etroit/inscription-${name}.png`, fullPage: true });
  });
}

/** Les trophées (#286) : les deux listes dépliées, à comparer à `joueur-mousse-carriere`. */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, les trophées se déplient au clavier et tout tient`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/player/p-lanterne');
    for (const title of ['D’où viennent ces badges', 'badges encore à gagner']) {
      const fold = page.locator('.pp-more > summary', { hasText: title });
      expect((await fold.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      await fold.focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('.pp-more[open]', { hasText: title })).toBeVisible();
    }
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });

    await page.screenshot({
      path: `screens/${folder}/profil-trophees-deplies.png`,
      fullPage: true,
      animations: 'disabled',
    });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
    expect(await page.locator('.pp-how h3, .pp-origins a').evaluateAll(brokenTexts)).toEqual([]);
    expect(await accessibilityProblems(page)).toEqual([]);
  });
}

/** Ouvre « Personnaliser ma page » au clavier, sur la page de ce joueur. */
async function openCustomizer(
  page: Page,
  site: string | undefined,
  width: number,
  address: string,
  account: string,
) {
  await openAt(page, site, width, address, account);
  // La fenêtre à l'écran, et non la page entière : la capture de la maquette est prise ainsi.
  await page.setViewportSize({ width, height: 900 });
  const opener = page.getByRole('button', { name: 'Personnaliser' });
  await opener.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Personnaliser ma page' });
  await expect(dialog.locator('.ak-loading')).toHaveCount(0);
  return { opener, dialog };
}

/** Rien ne dépasse de la fenêtre en largeur, ni de la page derrière elle. */
async function expectWindowFits(page: Page, dialog: Locator, width: number) {
  expect(await dialog.evaluate((box) => box.scrollWidth - box.clientWidth)).toBe(0);
  const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
}

/** Ce qui gêne dans la fenêtre seule, dépliée en entier : la page derrière elle ne se lit plus. */
async function customizerProblems(page: Page, width: number) {
  await page.locator('dialog').evaluate((dialog) => {
    dialog.scrollTop = 0;
  });
  await page.setViewportSize({ width, height: 5000 });
  const alone = await page.addStyleTag({
    content: `.lb-page > :not(dialog), footer, .navbar, .bottom-bar { display: none !important; }
      .ak-dialog { max-height: none !important; }`,
  });
  // Sur la CI, la première image après l'agrandissement montre parfois encore l'ancienne place de la
  // fenêtre : elle est jetée. Un défaut se mesure deux fois ; un vrai reste.
  await page.screenshot({ fullPage: true });
  let problems = await accessibilityProblems(page);
  if (problems.some((problem) => problem.startsWith('Contraste'))) {
    problems = await accessibilityProblems(page);
  }
  await alone.evaluate((style) => {
    (style as HTMLStyleElement).remove();
  });
  await page.setViewportSize({ width, height: 900 });
  // Sans la page, le titre de la fenêtre n'a plus de h1 au-dessus de lui.
  return problems.filter((problem) => !problem.startsWith('Titre'));
}

/** Personnaliser sa page (#110, #290), à comparer à `fenetre-personnalisation`. */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, les boutons tiennent, et la carte se lit sur chaque fond et palier`, async ({
    page,
    baseURL,
  }) => {
    // Neuf mesures d'accessibilité : une par fond et par palier.
    test.slow();
    await openAt(page, baseURL, width, '/player/p-fanal', 'fanal');
    // Quatre boutons sur une ligne ; sur le plus petit écran, les deux liens passent dessous.
    const buttons = page.locator('.pp-buttons > *');
    await expect(buttons).toHaveCount(4);
    const tops = await buttons.evaluateAll((all) =>
      all.map((button) => Math.round(button.getBoundingClientRect().top)),
    );
    expect(tops.filter((top) => top === tops[0])).toHaveLength(width === 320 ? 2 : 4);
    await page.screenshot({
      path: `screens/${folder}/profil-personnalise.png`,
      fullPage: true,
      animations: 'disabled',
    });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
    expect.soft(await accessibilityProblems(page), 'La carte de tous').toEqual([]);

    const card = page.locator('.pp-card .pch-host');
    for (const background of ['desert', 'spice_storm', 'void', 'champion', 'neon_city']) {
      await card.locator('.pch-frame').evaluate((frame, name) => {
        frame.setAttribute('data-background', name);
      }, background);
      await card.screenshot({
        path: `screens/${folder}/carte-${background}.png`,
        animations: 'disabled',
      });
      expect.soft(await accessibilityProblems(page), `Le fond ${background}`).toEqual([]);
    }

    // Un titre s'affiche dès Argent, sur le fond du palier.
    for (const tier of ['argent', 'or', 'elite']) {
      await card.locator('.pch-frame').evaluate((frame, rank) => {
        frame.removeAttribute('data-background');
        frame.setAttribute('data-rank', rank);
      }, tier);
      expect.soft(await accessibilityProblems(page), `Le palier ${tier}`).toEqual([]);
    }
  });

  test(`en ${width} px, la fenêtre « Personnaliser ma page » tient et se lit`, async ({
    page,
    baseURL,
  }) => {
    test.slow();
    const { dialog } = await openCustomizer(page, baseURL, width, '/player/p-fanal', 'fanal');
    const capture = async (name: string) => {
      await expectWindowFits(page, dialog, width);
      await page.screenshot({ path: `screens/${folder}/${name}.png`, animations: 'disabled' });
    };
    await expect(dialog.getByRole('button', { name: 'Enregistrer' })).toBeVisible();
    await capture('personnaliser');
    await dialog.getByRole('button', { name: 'Retirer ma photo' }).click();
    await expect(dialog.getByText(/^Ta photo est retirée/)).toBeVisible();
    await capture('personnaliser-photo-retiree');
    for (const target of await dialog
      .locator('.reg-role, .cc-badge, .ak-button, summary, input[type=text]')
      .all()) {
      expect((await target.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }

    await dialog.getByText('Titres à débloquer').click();
    await dialog.getByRole('button', { name: 'Ajouter', exact: true }).click();
    await expect(dialog.getByRole('alert')).toBeVisible();
    await capture('personnaliser-deplie');

    // La carte montre chaque fond avant tout enregistrement, même en bas des choix.
    const card = dialog.locator('.cc-preview .pch-frame');
    if (width < 860) {
      await expect(card).toBeHidden();
    } else {
      for (const [label, background] of [
        ['Désert', 'desert'],
        ['Neon City', 'neon_city'],
      ] as const) {
        await dialog.getByRole('radio', { name: label }).check();
        await expect(card).toHaveAttribute('data-background', background);
      }
      await dialog.getByRole('button', { name: 'Enregistrer' }).scrollIntoViewIfNeeded();
      await expect(card).toBeInViewport({ ratio: 0.95 });
      await capture('personnaliser-en-bas');
    }
    // Les titres à débloquer sont dépliés pendant la mesure.
    expect(await customizerProblems(page, width)).toEqual([]);
  });

  for (const [name, address, account, message] of [
    ['bronze', '/player/p-mousse', 'mousse', /Titres déjà débloqués/],
    ['sans-carte', '/player/p-goemon', 'goemon', /Tu n’as pas de carte en ce moment/],
  ] as const) {
    test(`en ${width} px, la fenêtre d’un joueur « ${name} » dit ce qu’il peut choisir`, async ({
      page,
      baseURL,
    }) => {
      const { dialog } = await openCustomizer(page, baseURL, width, address, account);
      await expect(dialog.getByText(message)).toBeVisible();

      await expectWindowFits(page, dialog, width);
      // Sans carte, la fenêtre garde la largeur de la maquette.
      if (width === 1320) {
        expect((await dialog.boundingBox())?.width).toBe(name === 'sans-carte' ? 560 : 880);
      }
      await page.screenshot({
        path: `screens/${folder}/personnaliser-${name}.png`,
        animations: 'disabled',
      });
      expect(await customizerProblems(page, width)).toEqual([]);
    });
  }

  for (const [account, message] of [
    ['fanal-panne', /n’ont pas pu être chargés/],
    ['fanal-expire', /Ta connexion a expiré/],
    ['fanal-refus', /ne permet plus ce titre, ce fond ou ces badges/],
  ] as const) {
    test(`en ${width} px, la fenêtre « ${account} » dit ce qui ne va pas et tient`, async ({
      page,
      baseURL,
    }) => {
      const { dialog } = await openCustomizer(page, baseURL, width, '/player/p-fanal', account);
      if (account === 'fanal-refus') {
        await dialog.getByRole('radio', { name: 'Désert' }).check();
        await dialog.getByRole('button', { name: 'Enregistrer' }).click();
      }
      await expect(dialog.getByRole('alert')).toHaveText(message);

      for (const button of await dialog.getByRole('button').all()) {
        expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      }
      await expectWindowFits(page, dialog, width);
      await page.screenshot({
        path: `screens/${folder}/personnaliser-${account.replace('fanal-', '')}.png`,
        animations: 'disabled',
      });
      expect(await customizerProblems(page, width)).toEqual([]);
    });
  }

  test(`en ${width} px, la fenêtre s’ouvre, se parcourt et se ferme au clavier`, async ({
    page,
    baseURL,
  }) => {
    const { opener, dialog } = await openCustomizer(
      page,
      baseURL,
      width,
      '/player/p-fanal',
      'fanal',
    );
    await expect(dialog.getByRole('button', { name: 'Enregistrer' })).toBeVisible();

    const stops: (string | null)[] = [];
    for (let i = 0; i < 30; i += 1) {
      await page.keyboard.press('Tab');
      const isInside = await dialog.evaluate((element) => element.contains(document.activeElement));
      if (!isInside) break;
      stops.push(await page.evaluate(focusedStop));
    }

    // Le premier arrêt est déjà dans la fenêtre, et chacun se voit.
    expect(stops.length).toBeGreaterThan(6);
    expect(stops.filter((stop) => stop !== null)).toEqual([]);
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(opener).toBeInViewport({ ratio: 1 });

    for (const name of ['Annuler', 'Enregistrer']) {
      await page.keyboard.press('Enter');
      await dialog.getByRole('radio', { name: 'Désert' }).check();
      await dialog.getByRole('button', { name }).focus();
      await page.keyboard.press('Enter');
      await expect(dialog).toHaveCount(0);
      await expect(opener, `Après « ${name} »`).toBeFocused();
    }
  });
}

/** La grande carte dans chacun de ses états (#285), à comparer à `joueur-lanterne-carriere`. */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
]) {
  for (const state of [
    'bronze',
    'argent',
    'or',
    'elite-photo-claire',
    'elite-sans-photo',
    'sans-equipe',
    'noms-longs',
    'fond-badges-longs',
  ]) {
    test(`en ${width} px, la carte « ${state} » s’affiche sans déborder`, async ({
      page,
      baseURL,
    }) => {
      await openAt(page, baseURL, width, `/player/p-carte-${state}`);
      const card = page.locator('.pp-card .pch-host');
      await expect(card.locator('.pch-artimg')).toHaveCount(state === 'elite-photo-claire' ? 1 : 0);
      await card.screenshot({
        path: `screens/${folder}/carte-${state}.png`,
        animations: 'disabled',
      });

      // Les textes restent dans la carte : un nom trop long est coupé, il ne pousse pas les autres.
      const outside = await card.evaluate((host) => {
        const box = host.getBoundingClientRect();
        return [...host.querySelectorAll('.pch-content *')]
          .filter((element) => {
            const { left, right, bottom } = element.getBoundingClientRect();
            return left < box.left || right > box.right || bottom > box.bottom;
          })
          .map((element) => element.outerHTML.slice(0, 80));
      });
      expect(outside).toEqual([]);
      const [badges, panel] = [
        await card.locator('.pch-badges').boundingBox(),
        await card.locator('.pch-statpanel').boundingBox(),
      ];
      if (badges === null || panel === null) throw new Error('Les badges ou les notes manquent.');
      expect(
        panel.y - (badges.y + badges.height),
        'Les badges collent aux notes',
      ).toBeGreaterThanOrEqual(4);
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
      expect(await accessibilityProblems(page), 'Accessibilité').toEqual([]);
    });
  }
}

test('les effets de la grande carte s’arrêtent quand on demande moins d’animations', async ({
  page,
  baseURL,
}) => {
  const running = () =>
    page
      .locator('.pp-card .pch-frame')
      .evaluate(
        (frame) =>
          frame.getAnimations({ subtree: true }).filter(({ playState }) => playState === 'running')
            .length,
      );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openAt(page, baseURL, 1320, '/player/p-carte-elite-photo-claire');
  await expect.poll(running).toBeGreaterThan(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });

  await expect.poll(running).toBe(0);
});

/** Le plus long titre, dans les deux langues, sur la carte la plus étroite. */
test('chaque titre tient sur une ligne de la carte', async ({ page, baseURL }) => {
  await openAt(page, baseURL, 320, '/player/p-fanal', 'fanal');
  const title = page.locator('.pch-title');
  const oneLine = (await title.boundingBox())?.height ?? 0;

  const titles = [DICTIONARY.fr, DICTIONARY.en].flatMap((texts) =>
    Object.entries(texts).filter(([key]) => key.startsWith('card.title.')),
  );
  expect(titles).toHaveLength(60);
  for (const [, text] of titles) {
    await title.evaluate((element, name) => {
      element.textContent = name;
    }, text);
    expect((await title.boundingBox())?.height, text).toBeCloseTo(oneLine, 0);
  }
});

/** Choisir l'édition à publier (#150) : la liste, puis les deux onglets qui la suivent. */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, l’admin choisit l’édition à publier et la page tient`, async ({
    page,
    baseURL,
  }) => {
    await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
    await openAt(page, baseURL, width, '/admin?drafts=plusieurs', 'carte');
    const capture = async (name: string) => {
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(contentWidth, `${name} défile horizontalement`).toBeLessThanOrEqual(width);
      // Les barres suivent la fenêtre : en haut de page, elles ne couvrent pas le contenu.
      await page.evaluate(() => {
        window.scrollTo(0, 0);
      });
      await page.screenshot({ path: `screens/${folder}/${name}.png`, fullPage: true });
    };
    const list = page.getByRole('combobox', { name: 'Édition à publier' });
    await expect(list).toHaveValue('e-2');
    expect((await list.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await capture('admin-plusieurs-brouillons');

    await page.getByRole('tab', { name: '2. Ce qui va changer' }).click();
    await expect(page.getByRole('button', { name: 'Publier les résultats' })).toBeVisible();
    await capture('admin-plusieurs-apercu');

    await list.selectOption('e-close');
    await expect(page.getByText(/^Saison 2 est clôturée/)).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Publier les résultats' })).toHaveCount(0);
    await capture('admin-saison-cloturee-apercu');

    await page.getByRole('tab', { name: '1. Saisie des résultats' }).click();
    await expect(page.getByRole('heading', { name: /^Coupe des Gardiens/ })).toBeVisible();
    await expect(page.locator('.admin-draft')).toHaveCount(2);
    await capture('admin-saison-cloturee-saisie');
  });
}

/** Confirmer avant de publier (#258) : au clavier, sans puis avec un MVP, puis au double clic. */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, publier se confirme au clavier`, async ({ page, baseURL }) => {
    await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
    await openAt(page, baseURL, width, '/admin?drafts=plusieurs', 'carte');
    await page.getByRole('tab', { name: '2. Ce qui va changer' }).click();
    const publish = page.getByRole('button', { name: 'Publier les résultats' });
    const question = page.locator('.admin-confirm:focus');
    const capture = async (name: string) => {
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(contentWidth, `${name} défile horizontalement`).toBeLessThanOrEqual(width);
      expect.soft(await accessibilityProblems(page), name).toEqual([]);
      await page.screenshot({ path: `screens/${folder}/${name}.png`, fullPage: true });
    };

    await publish.press('Enter');
    await expect(question).toContainText('Pas de MVP.');
    await capture('admin-publier-sans-mvp');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Oui, publier' })).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(publish).toBeFocused();

    const mvp = page.getByLabel('MVP de soirée');
    await mvp.selectOption({ index: 1 });
    await publish.press('Enter');
    await expect(question).toContainText('MVP : ');
    await capture('admin-publier-avec-mvp');
    await page.keyboard.press('Escape');
    await expect(publish).toBeFocused();

    // Le second clic tombe là où était le bouton : il ne doit pas répondre « oui ».
    // La source de démonstration refuse toute publication : un envoi se verrait.
    await publish.dblclick();
    await expect(page.getByRole('button', { name: 'Oui, publier' })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
}

/** Simuler la formule (#118) : les étapes jusqu'à la confirmation, puis les deux cas sans avant/après. */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, l’admin simule une formule et prépare sa note de patch`, async ({
    page,
    baseURL,
  }) => {
    // Six mesures d'accessibilité : une par étape et par cas.
    test.slow();
    await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
    const openTab = async (drafts = '') => {
      await openAt(page, baseURL, width, `/admin?drafts=${drafts}`, 'carte');
      await page.getByRole('tab', { name: 'Simuler la formule' }).click();
    };
    const capture = async (name: string) => {
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(contentWidth, `${name} défile horizontalement`).toBeLessThanOrEqual(width);
      expect.soft(await accessibilityProblems(page), name).toEqual([]);
      await page.screenshot({
        path: `screens/${folder}/${name}.png`,
        fullPage: true,
        animations: 'disabled',
      });
    };
    const otherFormula = page.getByRole('radio', { name: /^Poids selon le type/ });
    const prepare = page.getByRole('button', { name: 'Préparer la note de patch' });

    await openTab();
    await expect(prepare).toHaveCount(0);
    await capture('admin-formule');

    await otherFormula.check();
    await expect(page.getByRole('list', { name: 'Avant / après' })).toBeVisible();
    await capture('admin-formule-simulee');

    await prepare.click();
    await page.getByLabel('Titre').fill('Les escales comptent moins');
    await page.getByLabel('Pourquoi ce changement').fill('Une règle inventée, pour les captures.');
    await page.getByLabel('La règle avant').fill('Escale : poids 2');
    await page.getByLabel('La règle après').fill('Escale : poids 1');
    await capture('admin-formule-texte');

    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.locator('.admin-confirm:focus')).toContainText('Publier cette note de patch');
    await capture('admin-formule-confirmation');

    await openTab('entre-saisons');
    await otherFormula.check();
    await expect(page.getByText(/^Aucune saison n’est ouverte/)).toBeVisible();
    await capture('admin-formule-entre-saisons');

    await openTab('sans-simulation');
    await otherFormula.check();
    await expect(page.getByRole('alert')).toHaveText(/pas encore en ligne/);
    await capture('admin-formule-panne');
  });
}

/**
 * La fiche de match (#125) s'imprime sur une feuille A4, en noir sur blanc et sans ce qui
 * l'entoure. Les cinq duels tiennent toujours sur la première page.
 */
for (const { name, address } of [
  { name: 'fiche-match', address: '/event/e-2/sheet/t-PHA/t-MAR' },
  // Un nom d'équipe très long, et un titulaire sans poste.
  { name: 'fiche-match-incomplete', address: '/event/e-2/sheet/t-GGL/t-MAR' },
]) {
  test(`« ${name} » imprimée tient sur une page A4, sans barre ni bouton`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, 1320, address);

    // Une feuille A4 entre ses marges d'un centimètre.
    const sheet = { width: 718, height: 1047 };
    await page.setViewportSize(sheet);
    await page.emulateMedia({ media: 'print' });

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (const hidden of [
      '.navbar',
      '.bottom-bar',
      '.site-footer',
      'canvas.flux',
      '.ak-trail',
      '.cs-page .ak-button',
    ]) {
      await expect(page.locator(hidden)).toBeHidden();
    }
    // Aucun fond : le papier reste blanc, sous un texte presque noir.
    for (const see of ['html', 'body', '.site', '.main-content', '.cs-page .ak-block']) {
      const area = page.locator(see).first();
      await expect(area).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(area).toHaveCSS('background-image', 'none');
    }
    for (const text of ['.cs-teams', '.cs-name', '.cs-seat-about', '.cs-talk', '.cs-note']) {
      await expect(page.locator(text).first()).toHaveCSS('color', 'rgb(6, 3, 16)');
    }
    await page.screenshot({ path: `screens/desktop/${name}-imprimee.png`, fullPage: true });
    const duels = page.locator('.cs-duel');
    await expect(duels).toHaveCount(5);
    for (const duel of await duels.all()) {
      await expect(duel).toHaveCSS('break-inside', 'avoid');
      const box = await duel.boundingBox();
      if (box === null) throw new Error('Un duel n’est pas affiché.');
      expect(box.y + box.height, 'Un duel dépasse la première page').toBeLessThanOrEqual(
        sheet.height,
      );
    }
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La feuille est trop étroite').toBeLessThanOrEqual(sheet.width);
    const margin = { top: '1cm', right: '1cm', bottom: '1cm', left: '1cm' };
    const pdf = await page.pdf({ format: 'A4', margin });
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
  });
}

/** À 390 px, chaque fiche a déjà sa capture parmi les `PAGES`. */
for (const { name, address } of PAGES.filter((page) => page.name.startsWith('fiche-match'))) {
  test(`en 320 px, la page « ${name} » tient`, async ({ page, baseURL }) => {
    await openAt(page, baseURL, 320, address);

    await page.screenshot({ path: `screens/etroit/${name}.png`, fullPage: true });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(320);
    const outside = await page.locator('.cs-results').evaluateAll(
      (all) =>
        all.filter((results) => {
          const duel = results.closest('.cs-duel')?.getBoundingClientRect();
          const { left, right } = results.getBoundingClientRect();
          return duel === undefined || left < duel.left - 0.5 || right > duel.right + 0.5;
        }).length,
    );
    expect(outside, 'Les derniers résultats débordent de leur duel').toBe(0);
  });
}

/** Partager le récap (#121) et une fiche (#250) : le vrai navigateur accepte, puis refuse la copie. */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  for (const { name, address, account, path } of [
    { name: 'accueil-recap', address: '/', path: '/event/e-1?recap=r-1' },
    { name: 'profil', address: '/player/p-fanal', account: 'fanal', path: '/player/p-fanal' },
    { name: 'profil-sans-partie', address: '/player/p-embrun', path: '/player/p-embrun' },
  ]) {
    test(`en ${width} px, un refus de copie montre le lien, sélectionné (${name})`, async ({
      page,
      baseURL,
    }) => {
      await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
      await page.addInitScript(() => {
        navigator.clipboard.writeText = () => Promise.reject(new Error('Refusé.'));
      });
      await openAt(page, baseURL, width, address, account);
      const share = page.getByRole('button', { name: 'Partager' });
      await share.focus();
      await page.keyboard.press('Enter');

      const field = page.getByRole('textbox', { name: /Copie ce lien/ });
      await expect(field).toBeFocused();
      const link = `${new URL(page.url()).origin}${path}`;
      await expect(field).toHaveValue(link);
      expect(await page.evaluate(() => getSelection()?.toString())).toBe(link);
      expect((await field.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      expect((await share.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
      // Les barres suivent la fenêtre : en haut de page, elles ne couvrent pas le bloc.
      await page.evaluate(() => {
        window.scrollTo(0, 0);
      });
      await page.screenshot({ path: `screens/${folder}/${name}-refus.png`, fullPage: true });
    });
  }
}

test('la copie acceptée met le lien du récap dans le presse-papiers et le dit', async ({
  page,
  baseURL,
}) => {
  await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await openAt(page, baseURL, 1320, '/');

  await page.getByRole('button', { name: 'Partager' }).click();

  await expect(page.getByText('Lien copié.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `${new URL(page.url()).origin}/event/e-1?recap=r-1`,
  );
  await page.screenshot({ path: 'screens/desktop/accueil-recap-copie.png', fullPage: true });
});

/** Restaurer une équipe archivée (#235) : ce que dit la confirmation. */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, restaurer une équipe se confirme au clavier`, async ({ page, baseURL }) => {
    await openAt(page, baseURL, width, '/admin/teams', 'carte');
    const restore = page.getByRole('button', { name: 'Restaurer EMB' });
    await restore.focus();
    await page.keyboard.press('Enter');

    await expect(page.locator('.admin-confirm:focus')).toContainText('avec un roster vide');
    await page.screenshot({
      path: `screens/${folder}/admin-equipes-restaurer.png`,
      fullPage: true,
    });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);

    await page.keyboard.press('Escape');
    await expect(restore).toBeFocused();
  });
}

/** Renommer un joueur (#234) : ce que dit la question de l'homonyme. */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, un pseudo déjà pris se confirme au clavier`, async ({ page, baseURL }) => {
    await openAt(page, baseURL, width, '/admin/profiles', 'carte');
    await page
      .getByRole('combobox', { name: 'Joueur à renommer' })
      .selectOption('Apprentitimonierdugrandlarge');
    await page.getByRole('textbox', { name: 'Nouveau pseudo' }).fill('Capitaine-au-long-cours');
    await page.keyboard.press('Enter');

    await expect(page.locator('.admin-confirm:focus')).toContainText('Les homonymes sont permis');
    await page.screenshot({
      path: `screens/${folder}/admin-profils-homonyme.png`,
      fullPage: true,
    });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Renommer' })).toBeFocused();
  });
}

/** Renommer une équipe (#236) : la question posée avant d'envoyer, puis un tag déjà pris. */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, renommer une équipe se confirme au clavier`, async ({ page, baseURL }) => {
    await openAt(page, baseURL, width, '/admin/teams', 'carte');
    await page.screenshot({ path: `screens/${folder}/admin-equipes.png`, fullPage: true });
    await page.getByRole('textbox', { name: 'Nouveau nom' }).fill('Gardiens du Grand Large');
    await page.getByRole('textbox', { name: 'Nouveau tag' }).fill('mar');
    await page.keyboard.press('Enter');

    await expect(page.locator('.admin-confirm:focus')).toContainText(
      'Renommer PHA · Phares en MAR · Gardiens du Grand Large ?',
    );
    await page.getByRole('button', { name: 'Oui, renommer' }).press('Enter');
    await expect(page.getByRole('alert')).toContainText('déjà le tag');
    await page.screenshot({
      path: `screens/${folder}/admin-equipes-renommer.png`,
      fullPage: true,
    });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Renommer' })).toBeFocused();
  });
}

/** Cadrer un logo (#288) : au clavier, dans un vrai navigateur, jusqu'à la règle du serveur. */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, l’admin cadre un logo au clavier et l’envoie`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/admin/teams', 'carte');
    // Un logo inventé, plus large que haut, sur fond transparent.
    const drawn = await page.evaluate(() => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 800, height: 500 });
      const pen = canvas.getContext('2d');
      if (!pen) throw new Error('Pas de canevas.');
      pen.fillStyle = '#f4d58a';
      pen.fillRect(0, 200, 800, 100);
      pen.fillStyle = '#c2553a';
      pen.arc(400, 250, 220, 0, 2 * Math.PI);
      pen.fill();
      return canvas.toDataURL('image/png').replace(/^.*,/, '');
    });
    const team = page.getByRole('region', { name: 'PHA · Phares' });
    await expect(team.getByRole('button', { name: 'Retirer le logo' })).toBeVisible();
    await team.getByLabel('Logo (PNG, JPEG ou WebP)').setInputFiles({
      name: 'logo.png',
      mimeType: 'image/png',
      buffer: Buffer.from(drawn, 'base64'),
    });
    const size = team.getByRole('slider', { name: 'Taille' });
    await size.focus();
    for (let i = 0; i < 20; i += 1) await page.keyboard.press('ArrowLeft');
    await expect(size).toHaveValue('80');
    await page.screenshot({ path: `screens/${folder}/admin-equipes-logo.png`, fullPage: true });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
    expect(await accessibilityProblems(page), 'Accessibilité').toEqual([]);

    await team.getByRole('button', { name: 'Enregistrer le logo' }).press('Enter');
    await expect(size).toHaveCount(0);
    await expect(team.getByRole('alert')).toHaveCount(0);

    await team.getByRole('button', { name: 'Retirer le logo' }).press('Enter');
    await expect(page.locator('.admin-confirm:focus')).toContainText('Retirer le logo de PHA');
    await page.keyboard.press('Escape');
    await expect(team.getByRole('button', { name: 'Retirer le logo' })).toBeFocused();
  });
}

/** Les inscrits dans l'espace admin (#120) : la confirmation, et les deux autres états en 320 px. */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, retirer un inscrit se confirme au clavier`, async ({ page, baseURL }) => {
    // Le jour des autres captures : l'édition est à venir, ses inscriptions sont ouvertes.
    await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
    await openAt(page, baseURL, width, '/admin/editions/e-ih', 'carte');
    const remove = page.getByRole('button', { name: 'Retirer Capitaine-au-long-cours' });
    await remove.focus();
    await page.keyboard.press('Enter');

    await expect(page.locator('.admin-confirm:focus')).toContainText(
      /Retirer Capitaine-au-long-cours de cette édition/,
    );
    await page.screenshot({
      path: `screens/${folder}/admin-inscrits-confirmation.png`,
      fullPage: true,
    });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);

    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Oui, retirer' })).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(remove).toBeFocused();
  });
}

for (const { name, address } of [
  { name: 'admin-inscrits', address: '/admin/editions/e-ih' },
  { name: 'admin-inscrits-aucun', address: '/admin/editions/e-vide' },
  { name: 'admin-chaines', address: '/admin/channels' },
]) {
  test(`en 320 px, le bloc admin tient (${name})`, async ({ page, baseURL }) => {
    await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
    await openAt(page, baseURL, 320, address, 'carte');
    await page.screenshot({ path: `screens/etroit/${name}.png`, fullPage: true });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(320);
  });
}

test('en 320 px, le choix du MVP de soirée tient et se touche au doigt', async ({
  page,
  baseURL,
}) => {
  await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
  await openAt(page, baseURL, 320, '/admin/editions/e-ligue', 'carte');
  const select = page.getByRole('combobox', { name: 'MVP de soirée' });
  const save = page.getByRole('button', { name: 'Enregistrer le MVP' });
  await expect(save).toBeDisabled();

  await select.selectOption('Hauban');

  await expect(save).toBeEnabled();
  for (const control of [select, save]) {
    expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  await page.screenshot({ path: 'screens/etroit/admin-mvp.png', fullPage: true });
  const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(320);
});

test('en 320 px, les matchs à venir et le classement de ligue d’une équipe tiennent', async ({
  page,
  baseURL,
}) => {
  await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
  await openAt(page, baseURL, 320, '/team/t-PHA');

  await page.screenshot({ path: 'screens/etroit/equipe.png', fullPage: true });
  const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(320);
  const names = page.locator(
    '.tm-standing-name, .tm-league .ak-team-link, .ak-page-banner-title, .tm-story, .ak-highlight-who, .ak-tile .ak-player-name',
  );
  expect(await names.count()).toBeGreaterThan(0);
  expect(await names.evaluateAll(brokenTexts)).toEqual([]);
  const toSheet = page.getByRole('link', { name: /^Fiche de match/ }).first();
  expect((await toSheet.boundingBox())?.height).toBeGreaterThanOrEqual(44);
});

for (const [name, width] of [
  ['desktop', 1320],
  ['mobile', 390],
  ['etroit', 320],
] as const) {
  test(`en ${width} px, l’historique d’une équipe s’ouvre et se parcourt`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/team/t-PHA');
    const history = page.getByRole('region', { name: 'Historique' });
    const bar = page.getByRole('navigation', { name: 'Dans cette page' });
    await expect(bar).toBeVisible({ visible: width <= 1000 });
    await expect(history.locator('.ak-series')).toHaveCount(8);
    expect(await history.locator('.ak-side-name .ak-team-link').evaluateAll(brokenTexts)).toEqual(
      [],
    );

    // La finale d'automne : quatre manches.
    const final = history.locator('.ak-series', { hasText: 'Grande finale' }).first();
    await final.locator('.ak-series-toggle').press('Enter');
    await expect(final.locator('.ak-series-game')).toHaveCount(4);
    await expect(final.locator('.ak-series-game').last()).toBeVisible();
    await page.screenshot({ path: `screens/${name}/equipe-historique.png`, fullPage: true });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);

    await history.getByRole('button', { name: 'Suivant' }).press('Enter');
    await expect(history.getByRole('list', { name: 'Séries, page 2 sur 2' })).toBeFocused();
    await history.getByRole('tab', { name: 'Saison 2' }).click();
    await expect(history.locator('.ak-series')).toHaveCount(3);
  });
}

/** Le pire cas : une illustration toute blanche, et une équipe à la couleur blanche. */
for (const width of [1320, 390, 320]) {
  for (const { name, address, color } of [
    { name: 'd’une équipe', address: '/team/t-PHA', color: null },
    { name: 'd’une équipe blanche', address: '/team/t-PHA', color: '#ffffff' },
    { name: 'd’une ligue', address: '/event/e-automne', color: null },
    { name: 'd’un In House', address: '/event/e-1', color: null },
  ]) {
    test(`en ${String(width)} px, la bannière ${name} se lit sur une illustration blanche`, async ({
      page,
      baseURL,
    }) => {
      await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
      await openAt(page, baseURL, width, address, undefined, NEUTRAL_IMAGE.replace('#556', '#fff'));
      await page.waitForLoadState('networkidle');
      if (color !== null) {
        await page.locator('.ak-page-banner').evaluate((banner: HTMLElement, value) => {
          banner.style.setProperty('--banner-color', value);
        }, color);
      }

      const problems = await accessibilityProblems(page);

      expect(problems.filter((problem) => problem.startsWith('Contraste'))).toEqual([]);
    });
  }
}

test('en 1440 px, les cinq cartes d’une équipe tiennent de front dans sa bannière', async ({
  page,
  baseURL,
}) => {
  await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
  await openAt(page, baseURL, 1440, '/team/t-PHA');

  await page.screenshot({ path: 'screens/large/equipe.png', fullPage: true });
  const cards = await page
    .locator('.tm-starters li')
    .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top));
  expect(cards).toHaveLength(5);
  expect(new Set(cards).size).toBe(1);
});

for (const address of [
  '/admin/editions/e-2',
  '/admin/teams',
  '/admin/profiles',
  '/admin/channels',
]) {
  test(`en 1320 px, les boutons de « ${address} » sont sur la ligne de leurs champs`, async ({
    page,
    baseURL,
  }) => {
    await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
    await openAt(page, baseURL, 1320, address, 'carte');

    // Le bas du bouton, comparé au bas du champ juste avant lui, s'ils se suivent sur une ligne.
    const gaps = await page.locator('.admin-form > .ak-button').evaluateAll((buttons) =>
      buttons.flatMap((button) => {
        const field = button.previousElementSibling?.getBoundingClientRect();
        const box = button.getBoundingClientRect();
        return field === undefined || box.top >= field.bottom
          ? []
          : [Math.abs(box.bottom - field.bottom)];
      }),
    );
    expect(gaps.length).toBeGreaterThan(0);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(1);
  });
}

test('en 320 px, la saisie des matchs à venir tient et se touche au doigt', async ({
  page,
  baseURL,
}) => {
  await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
  await openAt(page, baseURL, 320, '/admin/editions/e-2', 'carte');
  await page.getByRole('button', { name: 'Corriger Les Phares contre Vent du Sud' }).click();
  const form = page.getByRole('form', { name: 'Corriger le match à venir' });

  // Journée, équipe A, équipe B, jour et heure.
  const controls = await form.locator('input, select').all();
  expect(controls).toHaveLength(5);
  for (const control of controls) {
    expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  await page.screenshot({ path: 'screens/etroit/admin-matchs-a-venir.png', fullPage: true });
  const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(320);
});

for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, la question du forfait tient et se touche au doigt`, async ({
    page,
    baseURL,
  }) => {
    await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
    await openAt(page, baseURL, width, '/admin/editions/e-2', 'carte');
    await page.getByRole('button', { name: 'Forfait : Les Phares contre Vent du Sud' }).click();
    await page.getByLabel('Équipe forfait').selectOption('Vent du Sud');

    const controls = await page.locator('.admin-scheduled-row').locator('button, select').all();
    expect(controls.length).toBeGreaterThan(0);
    for (const control of controls) {
      expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    await page.screenshot({ path: `screens/${folder}/admin-forfait.png`, fullPage: true });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
  });
}

for (const width of [320, 390]) {
  test(`en ${width} px, le classement de soirée montre le total sans défiler`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/event/e-1');
    await page.getByText('Classement de soirée', { exact: true }).click();

    await page.screenshot({ path: `screens/etroit/classement-${width}.png`, fullPage: true });
    const table = page.locator('.ev-soiree-scroll');
    const hidden = await table.evaluate((box) => box.scrollWidth - box.clientWidth);
    expect(hidden, 'Le tableau défile sur le côté').toBeLessThanOrEqual(0);
    const total = page.getByRole('columnheader', { name: 'Total' });
    await total.scrollIntoViewIfNeeded();
    await expect(total).toBeInViewport({ ratio: 1 });
    expect(await page.locator('.ev-team-link').evaluateAll(brokenTexts)).toEqual([]);
  });
}

for (const [name, address, texts] of [
  ['equipes', '/event/e-1', '.ev-team-link, .ev-people .ak-player-name, .recap-list a'],
  ['tableau', '/event/e-automne', '.ev-bracket-team, .ev-team-link, .ak-highlight-value'],
  [
    'hors-saison',
    '/event/e-hors-saison',
    '.ev-lineup .ak-player-name, .ev-lineup .ak-player-name a',
  ],
] as const) {
  test(`en 320 px, une édition se lit en entier (${name})`, async ({ page, baseURL }) => {
    await openAt(page, baseURL, 320, address);

    await page.screenshot({ path: `screens/etroit/edition-${name}.png`, fullPage: true });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(320);
    expect(await page.locator(texts).count()).toBeGreaterThan(0);
    expect(await page.locator(texts).evaluateAll(brokenTexts)).toEqual([]);
  });
}

test('en 390 px, une carte en rangée atteinte au clavier entre dans l’écran', async ({
  page,
  baseURL,
}) => {
  await openAt(page, baseURL, 390, '/event/e-lan');
  const last = page.locator('.ak-card-row a').last();
  await expect(last).not.toBeInViewport({ ratio: 1 });

  await page.locator('.ak-card-row a').first().focus();
  const count = await page.locator('.ak-card-row a').count();
  for (let i = 1; i < count; i += 1) await page.keyboard.press('Tab');

  await expect(last).toBeFocused();
  await expect(last).toBeInViewport({ ratio: 1 });
});

/** La barre des sections d'une page, sur téléphone (#292, #290). */
for (const [width, picture, address, button, heading] of [
  [390, 'mobile/edition-barre', '/event/e-automne', 'Séries', 'Toutes les séries'],
  [390, 'mobile/profil-barre', '/player/p-lanterne', 'Trophées', 'Trophées et rencontres'],
  [320, 'etroit/profil-barre', '/player/p-lanterne', 'Trophées', 'Trophées et rencontres'],
] as const) {
  test(`en ${String(width)} px, la barre de la page mène à une section, et reste à l’écran (${picture})`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, address);
    const jumps = page.getByRole('navigation', { name: 'Dans cette page' });
    const jump = jumps.getByRole('button', { name: button });

    await jump.press('Enter');

    const title = page.getByRole('heading', { name: heading, exact: true });
    await expect(title).toBeInViewport({ ratio: 1 });
    await expect(jumps).toBeInViewport({ ratio: 1 });
    const [bar, box] = [await jumps.boundingBox(), await title.boundingBox()];
    expect(box?.y).toBeGreaterThanOrEqual((bar?.y ?? 0) + (bar?.height ?? 0));
    await expect(jumps.locator('[aria-current="true"]')).toHaveText([button]);
    await expect(jump).toBeInViewport({ ratio: 1 });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
    // Le clavier repart de la section, pas de la barre.
    await page.keyboard.press('Tab');
    await expect(page.locator('.ak-jump-target:focus-within').filter({ has: title })).toBeVisible();
    await page.screenshot({ path: `screens/${picture}.png` });
  });
}

for (const { name, width } of VIEWPORTS) {
  test(`en ${width} px, le lien copié d’une série l’ouvre au bon endroit`, async ({
    page,
    baseURL,
  }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await openAt(page, baseURL, width, '/event/e-automne');
    const series = page.locator('.ak-series', { hasText: 'Journée 1' }).last();
    await series.locator('.ak-series-toggle').press('Enter');
    await series.getByRole('button', { name: 'Copier le lien' }).click();
    await expect(series.getByText('Lien copié.')).toBeVisible();
    const link = new URL(await page.evaluate(() => navigator.clipboard.readText()));

    await openAt(page, baseURL, width, `${link.pathname}${link.search}`);

    await expect(series.locator('.ak-series-game').first()).toBeVisible();
    await expect(series.locator('.ak-series-line')).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `screens/${name}/edition-serie-lien.png` });
  });
}

test('en 320 px, les champions, les trophées et les rencontres d’un joueur tiennent sans couper un nom', async ({
  page,
  baseURL,
}) => {
  await openAt(page, baseURL, 320, '/player/p-lanterne');
  await page.locator('.pp-play').getByRole('button', { name: 'Champions' }).click();

  await page.screenshot({ path: 'screens/etroit/profil.png', fullPage: true });
  const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(320);
  for (const names of ['.pp-champions b', '.pp-badges b']) {
    expect(await page.locator(names).count()).toBeGreaterThan(0);
    expect(await page.locator(names).evaluateAll(brokenTexts)).toEqual([]);
  }
  const trophies = page.locator('.pp-trophies');
  for (const button of ['Avec', 'Contre']) {
    await trophies.getByRole('button', { name: button }).click();
    const shown = trophies.locator('.is-shown .pp-encounters');
    await expect(shown.locator('li')).toHaveCount(3);
    // Sans le lien, le pseudo est directement dans le gras.
    const names = shown.locator('b a, b:not(:has(a))');
    expect(await names.evaluateAll(brokenTexts)).toEqual([]);
    for (const row of await shown.locator('li').all()) {
      expect((await row.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
  }
});

/** « Sa note », « Son jeu », « Trophées et rencontres » (#290) : côte à côte sur grand écran, un bloc à la fois sur téléphone. */
for (const [width, folder] of [
  [390, 'mobile'],
  [320, 'etroit'],
] as const) {
  for (const [name, part, address, buttons] of [
    ['note-carriere', '.pp-rating', '/player/p-lanterne', ['Le calcul', 'Progression', 'Records']],
    [
      'note-saison',
      '.pp-rating',
      '/player/p-lanterne?season=s-3',
      ['Le calcul', 'Progression', 'Rang'],
    ],
    ['note-pseudo-long', '.pp-rating', '/player/p-apprenti', ['Le calcul', 'Champions']],
    ['jeu-carriere', '.pp-play', '/player/p-lanterne', ['Moyennes', 'Champions', 'Comparaison']],
    [
      'jeu-saison',
      '.pp-play',
      '/player/p-lanterne?season=s-3',
      ['Moyennes', 'Champions', 'Comparaison'],
    ],
    ['trophees-carriere', '.pp-trophies', '/player/p-lanterne', ['Trophées', 'Avec', 'Contre']],
    [
      'trophees-saison',
      '.pp-trophies',
      '/player/p-lanterne?season=s-2',
      ['Trophées', 'Avec', 'Contre'],
    ],
    ['trophees-soiree', '.pp-trophies', '/player/p-apprenti', ['Trophées', 'Avec', 'Contre']],
  ] as const) {
    test(`en ${String(width)} px, la section montre un bloc à la fois (${name})`, async ({
      page,
      baseURL,
    }) => {
      await openAt(page, baseURL, width, address);
      const section = page.locator(part);

      for (const [i, button] of buttons.entries()) {
        const choice = section.locator('.pp-deck-choice').getByRole('button', { name: button });
        await choice.click();

        expect((await choice.boundingBox())?.height).toBeGreaterThanOrEqual(44);
        await expect(section.locator('.pp-deck > .ak-block:visible')).toHaveCount(1);
        const cut = await choice.evaluate((button) => button.scrollWidth - button.clientWidth);
        expect(cut, `« ${button} » dépasse de son bouton`).toBeLessThanOrEqual(0);
        const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
        expect(await accessibilityProblems(page)).toEqual([]);
        await section.screenshot({
          path: `screens/${folder}/profil-${name}-${String(i + 1)}.png`,
          animations: 'disabled',
        });
      }
    });
  }
}

test('en 1320 px, les trois blocs de « Sa note » se voient ensemble, et le calcul s’ouvre au clavier', async ({
  page,
  baseURL,
}) => {
  await openAt(page, baseURL, 1320, '/player/p-lanterne');
  const section = page.locator('.pp-rating');
  await expect(section.locator('.ak-block:visible')).toHaveCount(3);
  await expect(section.locator('.pp-deck-choice')).toBeHidden();

  await section.locator('summary').focus();
  await page.keyboard.press('Enter');

  await expect(section.getByText('Plancher à 60')).toBeVisible();
  await expect(section.getByRole('link', { name: 'notes de patch' })).toBeVisible();
  await section.screenshot({
    path: 'screens/desktop/profil-note-calcul.png',
    animations: 'disabled',
  });
});

test('en 1320 px, les trois blocs de « Son jeu » se voient ensemble', async ({ page, baseURL }) => {
  for (const [name, query] of [
    ['carriere', ''],
    ['saison', '?season=s-3'],
  ]) {
    await openAt(page, baseURL, 1320, `/player/p-lanterne${query}`);
    const section = page.locator('.pp-play');

    await expect(section.locator('.ak-block:visible')).toHaveCount(3);
    await expect(section.getByRole('img', { name: /^Impact/ })).toBeVisible();
    await section.screenshot({
      path: `screens/desktop/profil-jeu-${name}.png`,
      animations: 'disabled',
    });
  }
});

test('en 1320 px, les trois blocs de « Trophées et rencontres » se voient ensemble', async ({
  page,
  baseURL,
}) => {
  for (const [name, address, isFirstWider] of [
    ['carriere', '/player/p-lanterne', true],
    ['saison', '/player/p-lanterne?season=s-2', true],
    ['soiree', '/player/p-apprenti', false],
  ] as const) {
    await openAt(page, baseURL, 1320, address);
    const section = page.locator('.pp-trophies');
    const blocks = section.locator('.pp-deck > .ak-block:visible');

    await expect(blocks).toHaveCount(3);
    const boxes = await blocks.evaluateAll((all) =>
      all.map((block) => {
        const { top, width } = block.getBoundingClientRect();
        return { top: Math.round(top), width: Math.round(width) };
      }),
    );
    expect(new Set(boxes.map(({ top }) => top)).size, 'Une seule rangée').toBe(1);
    const [first, second] = boxes.map(({ width }) => width);
    expect((first ?? 0) > (second ?? 0) * 1.5).toBe(isFirstWider);
    await section.screenshot({
      path: `screens/desktop/profil-trophees-${name}.png`,
      animations: 'disabled',
    });
  }
});

/** L'historique d'un joueur (#289) : une série, sa manche, et ses dix joueurs, au clavier. */
for (const [name, width] of [
  ['desktop', 1320],
  ['mobile', 390],
  ['etroit', 320],
] as const) {
  test(`en ${width} px, une série de l’historique s’ouvre au clavier jusqu’à ses dix joueurs`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/player/p-lanterne');
    const history = page.getByRole('region', { name: 'Historique' });
    await history
      .getByRole('button', { name: /Coupe des Récifs/ })
      .last()
      .press('Enter');
    await history.getByRole('button', { name: /Manche 2/ }).press('Enter');
    await expect(history.getByRole('table')).toHaveCount(2);

    await expect(history.getByRole('button', { name: /Manche 2/ })).toBeFocused();
    await history.screenshot({ path: `screens/${name}/historique-ouvert.png` });
    expect(await history.locator('.ak-player-name:visible').evaluateAll(brokenTexts)).toEqual([]);
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
  });
}

/** Sa place dans la mise en page : l'animation d'entrée le décale encore à sa première image. */
const layoutTop = (locator: Locator) =>
  locator.evaluate((element: HTMLElement) => {
    let y = 0;
    for (let box: Element | null = element; box instanceof HTMLElement; box = box.offsetParent) {
      y += box.offsetTop;
    }
    return y;
  });

/** Ouvre une page à cette largeur, une fois son contenu affiché. */
async function openAt(
  page: Page,
  site: string | undefined,
  width: number,
  address: string,
  account?: string,
  image?: string,
) {
  if (site === undefined) throw new Error('baseURL manque dans playwright.config.ts.');
  await isolate(page, site, image);
  await page.setViewportSize({ width, height: 844 });
  await page.goto(demoUrl(address, account));
  await expect(page.getByRole('contentinfo')).toBeVisible();
  await expect(page.getByRole('status')).toHaveCount(0);
  // Une partie de page qui charge sans le redire : elle doit finir aussi.
  await expect(page.locator('.ak-loading')).toHaveCount(0);
  // Les mesures dépendent des polices : la police de secours est plus large.
  await page.evaluate(() => document.fonts.ready);
  await waitForFlux(page);
}

for (const { name, address, account } of PAGES) {
  test(`en 390 px, la barre du bas ne cache pas la fin de la page « ${name} »`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, 390, address, account);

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

/** Le récap nomme chaque nouveau, sans s'étirer sur l'accueil (ADR 0070, #253). */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, 24 nouveaux d’un coup tiennent sur l’accueil et sur leur récap`, async ({
    page,
    baseURL,
  }) => {
    const capture = async (name: string) => {
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
      // Avant le contrôle d'accessibilité, qui referme ce qui est déplié.
      await page.screenshot({ path: `screens/${folder}/${name}.png`, fullPage: true });
      expect(await accessibilityProblems(page), 'Accessibilité').toEqual([]);
    };
    const names = page.locator('.recap-list a:visible');

    await openAt(page, baseURL, width, '/?home=premiere-soiree');
    await expect(names).toHaveCount(5);
    await capture('nouveaux-accueil');

    await page.getByText('19 autres joueurs').click();
    await expect(names).toHaveCount(24);
    await capture('nouveaux-accueil-deplies');

    // L'ancienne adresse du récap mène à la page de l'événement (ADR 0080).
    await openAt(page, baseURL, width, '/recap/r-premiere');
    await expect(names).toHaveCount(4);
    await page.getByText('20 autres joueurs').click();
    await expect(names).toHaveCount(24);
    await capture('nouveaux-recap');
  });
}

/** L'essentiel d'une page dans le premier écran d'un téléphone (#229), sans défiler. */
for (const [name, home, account] of [
  ['visiteur', 'inhouse', undefined],
  ['non-inscrit', 'inhouse', 'carte'],
  ['inscrit', 'inhouse', 'inscrit'],
  ['sans-carte', 'inhouse', 'sans-carte'],
  ['hors-discord', 'inhouse', 'hors-discord'],
  ['sans-inscription', 'sans-inscription', undefined],
  ['aucun-evenement', 'aucun-evenement', undefined],
  ['en-direct', 'en-direct', undefined],
  ['premiere-soiree', 'premiere-soiree', undefined],
] as const) {
  test(`en 390 px, l’inscription et le début du récap se voient sans défiler (${name})`, async ({
    page,
    baseURL,
  }) => {
    await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
    await openAt(page, baseURL, 390, `/?home=${home}`, account);
    await expect(page.locator('.reg-panel[aria-busy]')).toHaveCount(0);

    await page.screenshot({ path: `screens/mobile/premier-ecran-accueil-${name}.png` });
    await expectAboveBottomBar(page, '.home-actions :is(a, button), .home-live a');
    await expectAboveBottomBar(page, '.home-recap-head .recap-label, .home-recap-head h2');
  });
}

for (const [name, address, account] of [
  ['joueur', '/player/p-lanterne', undefined],
  ['avec-compte-riot', '/player/p-fanal', undefined],
  ['sa-carte', '/player/p-fanal', 'fanal'],
  ['pseudo-long-sans-equipe', '/player/p-apprenti', undefined],
] as const) {
  test(`en 390 px, la bannière d’un profil se voit en entier, puis le haut de sa carte (${name})`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, 390, address, account);

    await page.screenshot({ path: `screens/mobile/premier-ecran-profil-${name}.png` });
    // La maquette met la bannière avant la carte : on doit voir qu'une carte suit.
    await expectAboveBottomBar(page, '.pp-banner');
    await expectAboveBottomBar(page, '.pp-card .pch-nameplate');
  });
}

for (const [name, address, blocks] of [
  ['accueil', '/', '.home-next, .home-top3, .home-recap, .home-agenda'],
  [
    'profil',
    '/player/p-lanterne',
    '.pp-name, .pp-card, .pp-story, .pp-seasons-played, .pp-rating, .pp-play, .pp-trophies',
  ],
] as const) {
  test(`en 390 px, le clavier et le lecteur d’écran suivent l’ordre affiché (${name})`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, 390, address);

    await expectReadInShownOrder(page, blocks);
  });
}

for (const [name, address] of [
  ['plusieurs saisons', '/player/p-lanterne'],
  ['une seule saison', '/player/p-fanal'],
] as const) {
  test(`en 1320 px, la carte d’un profil ne saute pas quand il finit de charger (${name})`, async ({
    page,
    baseURL,
  }) => {
    const cardTop = () => layoutTop(page.locator('.pp-card'));
    await openAt(page, baseURL, 1320, address);
    const ready = await cardTop();

    await page.goto(`${demoUrl(address)}&data=attente`);
    await expect(page.locator('.ak-loading')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    expect(Math.abs(ready - (await cardTop()))).toBeLessThanOrEqual(1);
  });
}

for (const width of [1320, 390, 320]) {
  test(`en ${String(width)} px, l’histoire d’une seule soirée tient dans la page`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/player/p-apprenti');

    await expect(page.getByRole('heading', { name: 'Une soirée avec Arrakis' })).toBeVisible();
    expect(await page.locator('.pp-story h2, .pp-moment h3').evaluateAll(brokenTexts)).toEqual([]);
  });

  test(`en ${String(width)} px, sans carte, l’histoire d’un joueur prend toute la largeur`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/player/p-corsaire');

    const story = await page.locator('.pp-story').boundingBox();
    const rating = await page.locator('.pp-rating').boundingBox();
    expect([story?.x, story?.width]).toEqual([rating?.x, rating?.width]);
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
    expect(await page.locator('.pp-story h2, .pp-moment h3').evaluateAll(brokenTexts)).toEqual([]);
    if (width === 320) {
      await page.screenshot({ path: 'screens/etroit/profil-hors-saison.png', fullPage: true });
    }
  });

  test(`en ${String(width)} px, toute la tuile d’une saison mène à cette saison`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/player/p-lanterne');
    const tiles = page.locator('.pp-season');
    await expect(tiles).toHaveCount(3);
    // Le lien couvre la carte : Playwright le prendrait pour un obstacle.
    await tiles.last().locator('.pch-host').click({ force: true });

    const seasons = page.getByRole('navigation', { name: 'Saisons' });
    await expect(seasons.getByRole('link', { name: 'Saison 3' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(tiles).toHaveCount(0);
  });
}

/** Le pire cas : une illustration toute blanche, et une équipe à la couleur blanche. */
for (const width of [1320, 390, 320]) {
  for (const [name, address] of [
    ['avec équipe', '/player/p-lanterne?season=s-2'],
    ['sans équipe', '/player/p-apprenti'],
    ['d’une seule saison', '/player/p-vigie'],
  ] as const) {
    test(`en ${String(width)} px, la bannière d’un joueur ${name} se lit sur une illustration blanche`, async ({
      page,
      baseURL,
    }) => {
      const white = NEUTRAL_IMAGE.replace('#556', '#fff');
      await openAt(page, baseURL, width, address, undefined, white);
      await page.waitForLoadState('networkidle');
      await page.locator('.pp-banner').evaluate((banner: HTMLElement) => {
        banner.style.setProperty('--banner-color', '#fff');
      });

      const problems = await accessibilityProblems(page);

      expect(problems.filter((problem) => problem.startsWith('Contraste'))).toEqual([]);
    });
  }
}

for (const width of [430, 390, 360, 320]) {
  test(`en ${String(width)} px, le rang passé à la ligne n’a pas de trait devant lui`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/player/p-lanterne?season=s-2');

    // Un filet se voit si son élément commence après le bord coupé de la ligne.
    const shownRules = await page.locator('.pp-identity').evaluate((line) => {
      const cut = line.getBoundingClientRect().left + 2;
      const items = [...line.children].map((item) => ({
        top: item.getBoundingClientRect().top,
        left: item.getBoundingClientRect().left,
        border: parseFloat(getComputedStyle(item).borderLeftWidth),
      }));
      return items.map(({ top, left, border }, i) => {
        const isFirstOfLine = i === 0 || top > (items[i - 1]?.top ?? 0) + 10;
        return isFirstOfLine && border > 0 && left + border > cut;
      });
    });
    expect(shownRules).toEqual([false, false, false]);
  });
}

test('en 1320 px, les titres d’un joueur d’une seule saison se rangent à gauche', async ({
  page,
  baseURL,
}) => {
  await openAt(page, baseURL, 1320, '/player/p-vigie');

  const titles = await page.locator('.pp-titles').boundingBox();
  const avatar = await page.locator('.pp-banner-main > .ak-avatar').boundingBox();
  if (titles === null || avatar === null) throw new Error('Les titres ou l’avatar manquent.');
  expect(Math.abs(titles.x - avatar.x)).toBeLessThanOrEqual(1);
});

test('en 390 px, aucune carte vide ne s’affiche pendant la lecture : elle descendrait ensuite', async ({
  page,
  baseURL,
}) => {
  await openAt(page, baseURL, 390, '/player/p-lanterne');

  await page.goto(`${demoUrl('/player/p-lanterne')}&data=attente`);

  await expect(page.locator('.pp-banner')).toBeVisible();
  await expect(page.locator('.pp-card')).toBeHidden();
});

/** Fanal ouvre sa page : il était Or à 88 à sa dernière visite, il est Élite à 93. */
async function openTierRise(page: Page, site: string | undefined, width: number) {
  if (site === undefined) throw new Error('baseURL manque dans playwright.config.ts.');
  const problems = await isolate(page, site);
  await page.addInitScript(() => {
    const seen = { seasonId: 's-3', tier: 'gold', rating: 88 };
    localStorage.setItem('arrakis_seen_tier:p-fanal', JSON.stringify(seen));
  });
  await page.setViewportSize({ width, height: 844 });
  await page.goto(demoUrl('/player/p-fanal', 'fanal'));
  await expect(page.locator('.pp-rise')).toBeVisible();
  await expect(page.locator('.ak-loading')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  return problems;
}

/** Ce que l'animation cache encore de la nouvelle carte ; `none` : on la voit en entier. */
const cardClip = (page: Page) =>
  page.locator('.pp-rising-new').evaluate((card) => getComputedStyle(card).clipPath);

for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, une montée de palier se joue sans rien déplacer, puis se dit`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // Le temps du site n'avance que sur demande : le message attend qu'on ait vu l'animation.
    await page.clock.install({ time: '2026-12-15T21:40:00.000Z' });
    await page.clock.pauseAt('2026-12-15T21:41:00.000Z');
    const problems = await openTierRise(page, baseURL, width);
    await expect(page.locator('.pp-rising.is-playing')).toBeVisible();
    const places = () =>
      page
        .locator('.pp-rising, .pp-rise, .pp-actions, .pp-story')
        .evaluateAll((all) =>
          all.map((element) => Math.round(element.getBoundingClientRect().top)),
        );
    /** Arrête l'animation à cet instant, l'attente de 0,5 s comprise. */
    const stopAt = (time: number) =>
      page.evaluate((currentTime) => {
        for (const animation of document.getAnimations()) {
          if (!(animation instanceof CSSAnimation)) continue;
          if (!animation.animationName.startsWith('pp-tier-')) continue;
          animation.pause();
          animation.currentTime = currentTime;
        }
      }, time);
    const picture = (moment: string) =>
      page.screenshot({ path: `screens/${folder}/montee-de-palier-${moment}.png` });

    await stopAt(0);
    await picture('avant');
    await stopAt(1000);
    await picture('pendant');
    const before = await places();
    await page.clock.runFor(2000);

    const message = page.getByRole('status');
    await expect(message).toContainText('Ta note passe de 88 à 93.');
    await expect(page.locator('.pch-frame')).toHaveCount(1);
    expect(await cardClip(page), 'La nouvelle carte est coupée').toBe('none');
    // Le message glisse de 6 px en apparaissant : on compare une fois qu'il est posé.
    await expect.poll(places, 'La page saute quand le message arrive').toEqual(before);
    await picture('apres');
    await page.screenshot({
      path: `screens/${folder}/montee-de-palier-page.png`,
      fullPage: true,
      animations: 'disabled',
    });
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
    expect(await accessibilityProblems(page), 'Accessibilité').toEqual([]);
    expect(problems).toEqual([]);
  });

  test(`en ${width} px, avec les animations réduites, une montée de palier se dit sans mouvement`, async ({
    page,
    baseURL,
  }) => {
    const problems = await openTierRise(page, baseURL, width);

    await expect(page.locator('.pch-frame')).toHaveCount(1);
    expect(await cardClip(page), 'La nouvelle carte est coupée').toBe('none');
    await expect(page.getByRole('status')).toContainText('Ta note passe de 88 à 93.');
    await page.screenshot({ path: `screens/${folder}/montee-de-palier-reduite.png` });
    if (width < 860) {
      await expectAboveBottomBar(page, '.pp-rising, .pp-rise, .pp-rise button');
      await expectReadInShownOrder(page, '.pp-rising, .pp-rise, .pp-story');
    }

    // Ni la carte ni les boutons de la bannière ne bougent à la fermeture.
    const still = page.locator('.pch-host, .pp-actions button');
    const places = () =>
      still.evaluateAll((all) => all.map((element) => element.getBoundingClientRect().top));
    const before = await places();
    await page.getByRole('button', { name: 'Fermer' }).focus();
    await page.keyboard.press('Enter');

    await expect(page.locator('.pp-rise')).toHaveCount(0);
    expect(await places()).toEqual(before);
    await expect(page.locator('.pp-card')).toBeFocused();
    expect(problems).toEqual([]);
  });
}

/** Le fondu des onglets, en px (`--fade` dans layout.css). */
const TAB_FADE = 32;

/** L'onglet choisi se voit en entier dans sa barre, hors des fondus. */
async function expectSelectedTabShown(page: Page) {
  const list = page.getByRole('tablist').first();
  const gaps = () =>
    list.evaluate((bar, fade) => {
      const tab = bar.querySelector('[aria-selected="true"]');
      if (tab === null) throw new Error('Aucun onglet choisi.');
      const [outer, inner] = [bar.getBoundingClientRect(), tab.getBoundingClientRect()];
      const before = bar.classList.contains('ak-tablist--more-before') ? fade : 0;
      const after = bar.classList.contains('ak-tablist--more-after') ? fade : 0;
      return Math.min(inner.left - outer.left - before, outer.right - inner.right - after);
    }, TAB_FADE);
  await expect.poll(gaps, 'L’onglet choisi est coupé').toBeGreaterThanOrEqual(-1);
}

for (const width of [320, 390]) {
  test(`en ${width} px, l’onglet ouvert à l’arrivée se montre en entier`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/admin', 'carte');

    await expectSelectedTabShown(page);
  });
}

/** L'espace admin a assez d'onglets pour déborder d'un téléphone. */
test('en 390 px, l’onglet choisi au clavier se montre en entier', async ({ page, baseURL }) => {
  await openAt(page, baseURL, 390, '/admin', 'carte');
  await page.getByRole('tab', { selected: true }).focus();

  for (const key of ['End', 'ArrowLeft', 'ArrowLeft', 'Home']) {
    await page.keyboard.press(key);

    await expect(page.getByRole('tab', { selected: true })).toBeFocused();
    await expectSelectedTabShown(page);
  }
});

test('en 320 px, un fondu ne marque que le côté où il reste des onglets', async ({
  page,
  baseURL,
}) => {
  await openAt(page, baseURL, 320, '/admin', 'carte');
  const list = page.getByRole('tablist');
  const scrollTo = (share: number) =>
    list.evaluate((bar, to) => {
      bar.scrollLeft = (bar.scrollWidth - bar.clientWidth) * to;
    }, share);

  await expect(list).toHaveClass('ak-tablist ak-tablist--more-after');
  await list.screenshot({ path: 'screens/etroit/onglets-debut.png' });

  await scrollTo(0.5);
  await expect(list).toHaveClass('ak-tablist ak-tablist--more-before ak-tablist--more-after');

  await scrollTo(1);
  await expect(list).toHaveClass('ak-tablist ak-tablist--more-before');
  await list.screenshot({ path: 'screens/etroit/onglets-fin.png' });
});

test('en 1320 px, les onglets tiennent sans fondu', async ({ page, baseURL }) => {
  await openAt(page, baseURL, 1320, '/admin', 'carte');

  await expect(page.getByRole('tablist')).toHaveClass('ak-tablist');
});

for (const { width, perRow } of [
  { width: 320, perRow: 2 },
  { width: 360, perRow: 2 },
  { width: 390, perRow: 2 },
  { width: 1320, perRow: 6 },
  { width: 1440, perRow: 6 },
]) {
  test(`en ${width} px, la page Joueurs range ${perRow} cartes par ligne, dans ses marges`, async ({
    page,
    baseURL,
  }) => {
    await openAt(page, baseURL, width, '/players');
    const title = await page.getByRole('heading', { level: 1 }).boundingBox();
    const boxes = await page
      .locator('.gallery-cards')
      .first()
      .locator('.ak-card-link')
      .evaluateAll((cards) =>
        cards.map((card) => card.getBoundingClientRect().toJSON() as DOMRect),
      );

    const firstRow = boxes.filter((box) => box.top === boxes[0]?.top);
    expect(firstRow).toHaveLength(perRow);
    // La même marge des deux côtés : celle du titre.
    const margin = title?.x ?? 0;
    expect(firstRow[0]?.left).toBeCloseTo(margin, 0);
    expect(firstRow.at(-1)?.right).toBeLessThanOrEqual(width - margin + 0.5);
    firstRow.slice(1).forEach((box, i) => {
      expect(box.left - (firstRow[i]?.right ?? 0)).toBeGreaterThanOrEqual(8);
    });
  });
}

test('en 320 px, la page Joueurs se lit et tient', async ({ page, baseURL }) => {
  await openAt(page, baseURL, 320, '/players');

  await page.screenshot({ path: 'screens/etroit/joueurs.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(await accessibilityProblems(page)).toEqual([]);
});

test('en 390 px, « Voir les 2 autres » mène le clavier à la première carte ajoutée', async ({
  page,
  baseURL,
}) => {
  await openAt(page, baseURL, 390, '/players');
  const more = page.getByRole('button', { name: 'Voir les 2 autres' });

  await more.focus();
  await page.keyboard.press('Enter');

  await expect(more).toHaveCount(0);
  await expect(page.locator('.gallery-cards').first().locator('li').nth(24)).toHaveText(/./);
  expect(await page.evaluate(focusedStop)).toBeNull();
  await expect(page.locator('.gallery-cards li:nth-child(25) a')).toBeFocused();
});

for (const width of [320, 390, 1320]) {
  for (const address of ['/players']) {
    test(`en ${width} px, les saisons s’ouvrent depuis le haut de « ${address} »`, async ({
      page,
      baseURL,
    }) => {
      await openAt(page, baseURL, width, address);
      const link = page.getByRole('main').getByRole('link', { name: 'Saisons' });

      await expect(link).toBeInViewport({ ratio: 1 });
      const box = await link.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.y).toBeLessThan(200);
    });
  }
}

for (const width of [320, 390]) {
  test(`en ${width} px, le titre des joueurs garde sa hauteur quand la police arrive`, async ({
    page,
    baseURL,
  }) => {
    const title = page.locator('.ak-page-title');
    await openAt(page, baseURL, width, '/players');
    const withFont = (await title.boundingBox())?.height;

    // Le titre s'affiche d'abord dans la police de secours, bien plus large.
    await page.route('**/*.woff2', (route) => route.abort());
    await page.reload();
    await expect(title).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    expect((await title.boundingBox())?.height).toBe(withFont);
  });
}

/** Chaque élément se voit en entier entre la barre du haut et celle du bas, page non défilée. */
async function expectAboveBottomBar(page: Page, selector: string) {
  const bar = await page.getByRole('navigation', { name: 'Navigation mobile' }).boundingBox();
  if (bar === null) throw new Error('La barre du bas n’est pas affichée.');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const elements = await page.locator(selector).all();
  expect(elements.length, selector).toBeGreaterThan(0);
  for (const element of elements) {
    const box = await element.boundingBox();
    if (box === null) throw new Error(`Pas affiché : ${selector}`);
    expect.soft(box.y, selector).toBeGreaterThanOrEqual(64);
    expect.soft(box.y + box.height, selector).toBeLessThanOrEqual(bar.y);
  }
}

/** Le clavier et le lecteur d'écran suivent le document : il est dans l'ordre affiché. */
async function expectReadInShownOrder(page: Page, selector: string) {
  const tops = await page
    .locator(selector)
    .evaluateAll((all) => all.map((element) => element.getBoundingClientRect().top));
  expect(tops.length).toBeGreaterThan(1);
  expect(tops).toEqual(tops.toSorted((a, b) => a - b));
}

for (const { width, shown, hidden } of [
  { width: 820, shown: 'Navigation principale', hidden: 'Navigation mobile' },
  { width: 599, shown: 'Navigation mobile', hidden: 'Navigation principale' },
  { width: 600, shown: 'Navigation principale', hidden: 'Navigation mobile' },
]) {
  test(`en ${width} px, seule la « ${shown} » est affichée`, async ({ page, baseURL }) => {
    await openAt(page, baseURL, width, '/seasons');

    await expect(page.getByRole('navigation', { name: shown })).toBeVisible();
    await expect(page.getByRole('navigation', { name: hidden })).toHaveCount(0);
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
    await page.screenshot({ path: `screens/barres/${width}.png` });
  });
}

for (const width of [320, 600, 1320]) {
  test(`en ${width} px, les barres tiennent en anglais`, async ({ page, baseURL }) => {
    await openAt(page, baseURL, width, '/how-it-works');

    await page.getByRole('button', { name: 'Switch to English' }).click();

    await expect(page.getByRole('contentinfo')).toContainText('How it works');
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `screens/barres/anglais-${width}.png`, fullPage: true });
  });
}

test('en 360 px, le menu tient sur une ligne, dans les deux langues', async ({ page, baseURL }) => {
  await openAt(page, baseURL, 360, '/seasons');
  const links = page.locator('.bottom-bar a');
  const expectOneLine = async () => {
    const boxes = await links.evaluateAll((all) =>
      all.map((link) => {
        const text = document.createRange();
        text.selectNodeContents(link);
        const { left, right } = text.getBoundingClientRect();
        return { left, right, lines: text.getClientRects().length };
      }),
    );
    expect(boxes.map(({ lines }) => lines)).toEqual([1, 1, 1, 1]);
    // Chaque texte finit avant le suivant, et le dernier avant le bord de l'écran.
    boxes.forEach(({ right }, index) => {
      expect(right).toBeLessThan(boxes[index + 1]?.left ?? 360);
    });
    expect(boxes[0]?.left).toBeGreaterThanOrEqual(0);
  };

  await expectOneLine();
  await page.screenshot({ path: 'screens/barres/360.png' });
  await inEnglish(page);
  await expect(links.last()).toHaveText('Seasons');

  await expectOneLine();
  await page.screenshot({ path: 'screens/barres/anglais-360.png' });
});

/** La barre sans débordement : ni la page ni la barre ne dépassent l'écran. */
async function expectBarFits(page: Page, width: number) {
  const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(width);
  const toggle = await page
    .getByRole('button', { name: /Menu du compte|Account menu/ })
    .boundingBox();
  const lang = await page.locator('.lang-toggle').boundingBox();
  const pill = await page.locator('.account-pill').boundingBox();
  if (toggle === null || lang === null || pill === null)
    throw new Error('La barre est incomplète.');
  expect(toggle.x + toggle.width, 'La flèche sort de l’écran').toBeLessThanOrEqual(width);
  expect(lang.x + lang.width, 'La pastille recouvre la langue').toBeLessThanOrEqual(pill.x);
}

const ACCOUNTS = ['carte', 'sans-carte', 'sans-note', 'pseudo-long', 'indisponible'];

for (const width of [1320, 1024, 820, 768, 600, 390, 360, 320]) {
  for (const account of ACCOUNTS) {
    test(`en ${width} px, la barre du compte « ${account} » et son menu tiennent`, async ({
      page,
      baseURL,
    }) => {
      await openAt(page, baseURL, width, '/how-it-works', account);
      await expect(page.locator('.account-pill')).toBeVisible();
      await expectBarFits(page, width);

      await page.getByRole('button', { name: 'Menu du compte' }).click();

      await expect(page.getByRole('link', { name: 'Admin', exact: true })).toBeVisible();
      const menu = await page.locator('.account-panel').boundingBox();
      if (menu === null) throw new Error('Le menu n’est pas affiché.');
      expect(menu.x).toBeGreaterThanOrEqual(0);
      expect(menu.x + menu.width).toBeLessThanOrEqual(width);
      await page.screenshot({ path: `screens/compte/${account}-${width}.png` });
    });
  }
}

for (const width of [320, 600, 1320]) {
  test(`en ${width} px, la barre du compte tient en anglais`, async ({ page, baseURL }) => {
    await openAt(page, baseURL, width, '/how-it-works', 'carte');
    await page.getByRole('button', { name: 'Switch to English' }).click();

    await page.getByRole('button', { name: 'Account menu' }).click();

    await expect(page.getByRole('link', { name: 'My card', exact: true })).toBeVisible();
    await expectBarFits(page, width);
    await page.screenshot({ path: `screens/compte/anglais-${width}.png` });
  });
}

/** Sur tablette, le nom du site laisse sa place au pseudo (#284). */
for (const account of ['carte', 'pseudo-long']) {
  test(`en 768 px, la pastille « ${account} » est aussi large qu’en 1320 px`, async ({
    page,
    baseURL,
  }) => {
    const pillWidth = async () => (await page.locator('.account-pill').boundingBox())?.width;
    await openAt(page, baseURL, 1320, '/how-it-works', account);
    const full = await pillWidth();

    await page.setViewportSize({ width: 768, height: 844 });
    const inFrench = await pillWidth();
    await inEnglish(page);
    const inEnglishToo = await pillWidth();

    expect(full).toBeGreaterThan(100);
    expect([inFrench, inEnglishToo]).toEqual([full, full]);
    await expectBarFits(page, 768);
    await page.screenshot({ path: `screens/compte/${account}-anglais-768.png` });
  });
}

test('en 360 px, le nom du site rétrécit à côté de la recherche et du compte, mais se lit', async ({
  page,
  baseURL,
}) => {
  await openAt(page, baseURL, 360, '/how-it-works', 'carte');

  const name = await page.locator('.navbar .brand-wordmark').boundingBox();

  expect(name?.width).toBeGreaterThanOrEqual(80);
});

/** Il n'y serait plus lisible (ADR 0084). */
test('en 359 px, le blason reste seul, sans le nom du site', async ({ page, baseURL }) => {
  await openAt(page, baseURL, 359, '/how-it-works', 'carte');

  await expect(page.locator('.navbar .brand-emblem')).toBeVisible();
  await expect(page.locator('.navbar .brand-wordmark')).toBeHidden();
});

for (const language of ['français', 'anglais'] as const) {
  test(`en 1024 px, la barre d’un visiteur tient en ${language}`, async ({ page, baseURL }) => {
    await openAt(page, baseURL, 1024, '/how-it-works');
    if (language === 'anglais') await inEnglish(page);

    const parts = await page
      .locator('.navbar .brand, .navbar-links a, .navbar-end > *')
      .evaluateAll((all) =>
        all.map((part) => {
          const { left, right } = part.getBoundingClientRect();
          return { left, right };
        }),
      );

    // Le blason, quatre liens, la recherche, la langue, « Se connecter » : aucun n'en recouvre un autre.
    expect(parts).toHaveLength(8);
    parts.forEach(({ right }, i) => {
      expect(right).toBeLessThanOrEqual(parts[i + 1]?.left ?? 1024);
    });
    await page.screenshot({ path: `screens/barres/visiteur-${language}-1024.png` });
  });
}

test('la barre ne saute pas quand la carte arrive', async ({ page, baseURL }) => {
  await openAt(page, baseURL, 1320, '/how-it-works', 'en-attente');
  const waiting = await page.locator('.account-loading').boundingBox();
  await page.screenshot({ path: 'screens/compte/en-attente-1320.png' });

  await openAt(page, baseURL, 1320, '/how-it-works', 'carte');
  const ready = await page.locator('.account-pill').boundingBox();

  if (waiting === null || ready === null) throw new Error('La pastille n’est pas affichée.');
  expect(ready.y).toBe(waiting.y);
  expect(ready.height).toBe(waiting.height);
  expect(Math.abs(ready.width - waiting.width)).toBeLessThanOrEqual(16);
});

test('le menu du compte s’ouvre, se parcourt et se ferme au clavier', async ({ page, baseURL }) => {
  await openAt(page, baseURL, 1320, '/how-it-works', 'carte');
  const toggle = page.getByRole('button', { name: 'Menu du compte' });
  await toggle.focus();

  await page.keyboard.press('Enter');
  for (const name of ['Ma carte', 'Admin']) {
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name, exact: true })).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Se déconnecter' })).toBeFocused();
  await page.keyboard.press('Escape');

  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  await page.keyboard.press('Space');
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('Tab');
  await expect(toggle, 'Sortir du menu le ferme').toHaveAttribute('aria-expanded', 'false');
});

test('un clic dans le vide ferme le menu et rend le focus à la flèche', async ({
  page,
  baseURL,
}) => {
  await openAt(page, baseURL, 1320, '/how-it-works', 'carte');
  const toggle = page.getByRole('button', { name: 'Menu du compte' });
  await toggle.click();

  await page.getByRole('heading', { level: 1 }).click();

  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
});

test('une déconnexion refusée se voit sous la barre', async ({ page, baseURL }) => {
  await openAt(page, baseURL, 390, '/how-it-works', 'deconnexion-refusee');
  await page.getByRole('button', { name: 'Menu du compte' }).click();

  await page.getByRole('button', { name: 'Se déconnecter' }).click();

  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'screens/compte/deconnexion-refusee-390.png' });
});

test('le fond Flux donne la même image à chaque ouverture', async ({ page, baseURL }) => {
  const capture = async () => {
    await openAt(page, baseURL, 390, '/how-it-works');
    return page.locator('canvas.flux').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  };

  expect(await capture()).toBe(await capture());
});

test('le fond Flux bouge quand l’écran accepte le mouvement', async ({ page, baseURL }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openAt(page, baseURL, 390, '/how-it-works');
  const flux = page.locator('canvas.flux');

  const before = await flux.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());

  await expect
    .poll(() => flux.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL()))
    .not.toBe(before);
});

/** Attend le fond Flux : il démarre après le premier affichage, donc parfois après le contenu. */
async function waitForFlux(page: Page) {
  const isDrawn = () =>
    page.locator('canvas.flux').evaluate((canvas: HTMLCanvasElement) => {
      const pen = canvas.getContext('2d');
      return pen?.getImageData(0, 0, canvas.width, canvas.height).data.some((value) => value > 0);
    });
  await expect.poll(isDrawn, 'Le fond Flux est vide').toBe(true);
}

/** Tout se parcourt au clavier (#126) : chaque arrêt se voit, en entier et sous aucune barre. */
for (const { width, height } of VIEWPORTS) {
  for (const [name, address, account] of [
    ['accueil', '/', undefined],
    ['classement', '/seasons', undefined],
    ['classement connecté', '/seasons', 'carte'],
    ['joueurs', '/players', undefined],
    ['notes de patch', '/patch-notes', undefined],
    ['profil', '/player/p-lanterne', undefined],
    ['édition', '/event/e-1', undefined],
    ['ligue', '/event/e-2', undefined],
    ['équipe', '/team/t-PHA', undefined],
    ['fiche de match', '/event/e-2/sheet/t-PHA/t-MAR', undefined],
    ['inscription', '/event/e-ih', 'inscrit'],
    ['admin', '/admin', 'carte'],
    ['admin d’une édition', '/admin/editions/e-ih', 'carte'],
  ] as const) {
    test(`en ${width} px, « ${name} » se parcourt au clavier sans perdre le focus de vue`, async ({
      page,
      baseURL,
    }) => {
      await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
      await openAt(page, baseURL, width, address, account);
      await page.setViewportSize({ width, height });
      const hidden: string[] = [];
      let stops = 0;
      let wasLast = false;

      for (; stops < 200; stops += 1) {
        await page.keyboard.press('Tab');
        const stop = await page.evaluate(focusedStop);
        if (stop === 'fin') break;
        if (stop !== null) hidden.push(stop);
        wasLast = await page.evaluate(isLastStop);
      }

      expect(stops).toBeGreaterThan(8);
      expect(stops, 'Le clavier reste coincé').toBeLessThan(200);
      expect(wasLast, 'Le focus s’est perdu avant la fin de la page').toBe(true);
      expect(hidden).toEqual([]);
    });
  }
}

/** Dans la page : est-ce le dernier lien, celui du pied de page ou de la barre du bas ? */
function isLastStop(): boolean {
  const links = [...document.querySelectorAll('.site-footer a, .bottom-bar a')];
  return document.activeElement === links.filter((link) => link.checkVisibility()).at(-1);
}

/** Dans la page : ce qui cache l'élément au focus ; null s'il se voit, « fin » après le dernier. */
function focusedStop(): string | null {
  const element = document.activeElement;
  if (element === null || element === document.body) return 'fin';
  const name = element.getAttribute('aria-label') ?? element.textContent;
  if (getComputedStyle(element).outlineStyle === 'none') return `${name} : sans contour`;
  const box = element.getBoundingClientRect();
  const x = Math.max(0, box.left) + Math.min(box.width, innerWidth) / 2;
  // Un contenu d'onglet dépasse l'écran : son début suffit. D'un grand champ de texte, Chrome
  // ne montre que la ligne où l'on écrit.
  const end = element.matches('textarea') ? box.top + 24 : Math.min(box.bottom, box.top + 300);
  for (const y of [box.top + 2, end - 2]) {
    const top = document.elementFromPoint(x, y);
    if (top === null || !(element.contains(top) || top.contains(element))) {
      return `${name} : caché`;
    }
  }
  return null;
}

test('« Aller au contenu » est le premier arrêt et saute la barre', async ({ page, baseURL }) => {
  await openAt(page, baseURL, 390, '/seasons');

  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Aller au contenu' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'screens/barres/aller-au-contenu-390.png' });
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');

  // Le premier lien du contenu : un joueur de la saison.
  await expect(page.locator('main :focus')).toHaveAttribute('href', /^\/player\//);
});

for (const [name, address, account] of [
  ['accueil', '/', undefined],
  ['classement', '/seasons', undefined],
  ['profil', '/player/p-lanterne', undefined],
  ['edition', '/event/e-1', undefined],
  ['admin', '/admin', 'carte'],
  ['admin-edition', '/admin/editions/e-ih', 'carte'],
] as const) {
  test(`agrandie à 200 % sur un écran de 1320 px, « ${name} » tient en largeur`, async ({
    page,
    baseURL,
  }) => {
    // Un zoom de 200 % divise par deux la largeur que la page voit.
    await openAt(page, baseURL, 660, address, account);

    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth, 'La page défile horizontalement').toBeLessThanOrEqual(660);
  });
}

/** Ce qui ne s'affiche qu'après un geste se lit et se nomme aussi bien que le reste (#126). */
for (const { width } of VIEWPORTS) {
  for (const [name, address, account, open] of [
    ['menu du compte', '/how-it-works', 'carte', (page: Page) => clickOn(page, 'Menu du compte')],
    ['choix du rôle', '/event/e-ih', 'carte', (page: Page) => clickOn(page, 'S’inscrire')],
    [
      'confirmation',
      '/admin/editions/e-ih',
      'carte',
      (page: Page) => clickOn(page, 'Retirer Capitaine-au-long-cours'),
    ],
    [
      'bouton survolé',
      '/admin',
      'carte',
      (page: Page) => page.locator('main .ak-button--primary').first().hover(),
    ],
    ['accueil en anglais', '/', undefined, inEnglish],
    ['classement en anglais', '/seasons', undefined, inEnglish],
    ['profil en anglais', '/player/p-lanterne', undefined, inEnglish],
    ['fiche de match en anglais', '/event/e-2/sheet/t-PHA/t-MAR', undefined, inEnglish],
  ] as const) {
    test(`en ${width} px, « ${name} » se lit et se nomme`, async ({ page, baseURL }) => {
      await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
      await openAt(page, baseURL, width, address, account);

      await open(page);

      expect(await accessibilityProblems(page)).toEqual([]);
    });
  }
}

function clickOn(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true }).click();
}

function inEnglish(page: Page) {
  return clickOn(page, 'Switch to English');
}

/** Ouvre la recherche rapide au clavier, sur cette page, une fois ses noms lus. */
async function openSearch(page: Page, site: string | undefined, width: number, address = '/') {
  await page.clock.setFixedTime('2026-12-15T21:40:00.000Z');
  await openAt(page, site, width, address, 'carte');
  // La fenêtre à l'écran, et non la page entière : la capture de la maquette est prise ainsi.
  await page.setViewportSize({ width, height: 900 });
  const opener = page.getByRole('button', { name: 'Rechercher', exact: true });
  await opener.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Rechercher' });
  await expect(dialog.getByText('Un joueur, une équipe ou un événement.')).toBeVisible();
  return { opener, dialog, results: dialog.getByRole('link') };
}

/** La recherche rapide (#294) : à comparer à `fenetre-recherche`. */
for (const { width, folder } of [
  { width: 1320, folder: 'desktop' },
  { width: 768, folder: 'etroit' },
  { width: 390, folder: 'mobile' },
  { width: 320, folder: 'etroit' },
]) {
  test(`en ${width} px, la fenêtre de recherche tient et se lit, vide puis remplie`, async ({
    page,
    baseURL,
  }) => {
    const { dialog, results } = await openSearch(page, baseURL, width);
    const capture = (name: string) =>
      page.screenshot({ path: `screens/${folder}/${name}-${width}.png`, animations: 'disabled' });
    await capture('recherche-vide');

    await page.keyboard.type('ma');
    await expect(results).toHaveCount(4);

    await capture('recherche');
    expect(await dialog.evaluate((box) => box.scrollWidth - box.clientWidth)).toBe(0);
    // Derrière elle, la page assombrie ne se lit plus : seule la fenêtre se mesure, sans titre h1.
    await page.addStyleTag({
      content: `main, footer, .bottom-bar, .navbar > :not(.navbar-end),
        .navbar-end > :not(dialog) { display: none !important; }`,
    });
    const problems = await accessibilityProblems(page);
    expect(problems.filter((problem) => !problem.startsWith('Titre'))).toEqual([]);
  });
}

test('la recherche prend les lettres tapées dès son ouverture', async ({ page, baseURL }) => {
  const { opener, dialog, results } = await openSearch(page, baseURL, 1320);
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();

  await page.keyboard.press('Enter');
  await page.keyboard.type('hauban');

  await expect(dialog.getByRole('searchbox')).toHaveValue('hauban');
  await expect(results).toHaveCount(1);
});

test('la recherche se parcourt avec Tab, dans l’ordre affiché', async ({ page, baseURL }) => {
  const { dialog, results } = await openSearch(page, baseURL, 1320);
  await page.keyboard.type('ma');
  await expect(results).toHaveText([/Matelot/, /Amarre/, /Marées/, /Ligue des Marées/]);

  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Fermer' })).toBeFocused();
  for (const result of await results.all()) {
    await page.keyboard.press('Tab');
    await expect(result).toBeFocused();
    expect(await page.evaluate(focusedStop)).toBeNull();
  }
});

test('Échap ferme la recherche et rend le focus à son bouton', async ({ page, baseURL }) => {
  const { opener, dialog } = await openSearch(page, baseURL, 1320);

  await page.keyboard.press('Escape');

  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('Entrée ouvre le premier résultat, et le clavier repart de sa page', async ({
  page,
  baseURL,
}) => {
  const { dialog, results } = await openSearch(page, baseURL, 1320);
  await page.keyboard.type('ligue des marees');
  await expect(results).toHaveCount(1);

  await page.keyboard.press('Enter');

  await expect(page.getByRole('heading', { level: 1, name: 'Ligue des Marées' })).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('main')).toBeFocused();
});

for (const [how, keys] of [
  ['Entrée', ['Enter']],
  ['son lien', ['Tab', 'Tab', 'Enter']],
] as const) {
  test(`choisir la page déjà ouverte avec ${how} rend le focus au bouton de recherche`, async ({
    page,
    baseURL,
  }) => {
    const { opener, dialog, results } = await openSearch(page, baseURL, 1320, '/event/e-2');
    await page.keyboard.type('ligue des marees');
    await expect(results).toHaveCount(1);

    for (const key of keys) await page.keyboard.press(key);

    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
}

test('la fenêtre de recherche tient en anglais, en 390 px', async ({ page, baseURL }) => {
  await openAt(page, baseURL, 390, '/how-it-works', 'carte');
  await inEnglish(page);

  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Search' });
  await expect(dialog.getByText('A player, a team or an event.')).toBeVisible();
  // « a » dépasse les six résultats : la phrase qui le dit se voit aussi.
  await page.keyboard.type('a');

  await expect(dialog.getByText(/^And \d+ more: refine your search\.$/)).toBeVisible();
  expect(await dialog.evaluate((box) => box.scrollWidth - box.clientWidth)).toBe(0);
  await page.screenshot({ path: 'screens/mobile/recherche-anglais-390.png' });
});
