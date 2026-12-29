// Les captures de la maquette (`docs/maquette/`), une par écran, en 1320 et 390 px de large. À
// relancer si la maquette change : `pnpm --filter @arrakis/frontend mockup-screens`.
//
// Les images des champions viennent de Riot (ddragon) : il faut le réseau. Le script échoue si
// une image manque, si la page plante ou si elle déborde.

/* global document -- dans `evaluate`, le code tourne dans la page */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const mockup = join(import.meta.dirname, '../../docs/maquette');
const mockupUrl = pathToFileURL(join(mockup, 'index.html')).href;

const VIEWPORTS = [
  { name: 'desktop', width: 1320, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

/** Les deux réglages en haut de la maquette : « Je suis » et « On est ». */
const VISITOR = '';
const EVENT_NIGHT = 'live';
const NEW_SEASON = '4';

const click = (selector) => (page) => page.locator(selector).first().click();

/**
 * Chaque écran : son adresse, qui regarde (Lanterne par défaut), quand (la saison 3 par défaut),
 * et ce qu'il faut ouvrir avant la photo. `dialog` : une fenêtre, prise à la taille de l'écran.
 * `only` : une partie de la page seulement. `until` : la page jusqu'à cette partie, quand la suite
 * est la même que sur une autre capture.
 */
const SCREENS = [
  { name: 'hub-connecte', address: '#/' },
  { name: 'hub-connecte-vigie', address: '#/', as: 'Vigie', until: '.you' },
  { name: 'hub-connecte-mousse', address: '#/', as: 'Mousse', until: '.you' },
  { name: 'hub-visiteur', address: '#/', as: VISITOR },
  { name: 'hub-soir-evenement', address: '#/', when: EVENT_NIGHT },
  { name: 'hub-debut-saison', address: '#/', when: NEW_SEASON },
  { name: 'evenements', address: '#/evenements' },
  { name: 'evenement-in-house', address: '#/evenement/arrakin-house-5' },
  { name: 'evenement-tournoi', address: '#/evenement/tournoi-de-noel' },
  { name: 'evenement-ligue', address: '#/evenement/ligue-d-automne' },
  { name: 'evenement-ligue-en-cours', address: '#/evenement/ligue-des-marees' },
  {
    name: 'evenement-serie-ouverte',
    address: '#/evenement/tournoi-de-noel/serie-6',
    only: '#histo',
  },
  { name: 'equipes', address: '#/equipes' },
  { name: 'equipe', address: '#/equipe/les-phares' },
  { name: 'joueurs', address: '#/joueurs' },
  { name: 'joueurs-liste', address: '#/joueurs', open: click('[data-k="pv"][data-v="Liste"]') },
  { name: 'joueur-lanterne-carriere', address: '#/joueur/lanterne' },
  { name: 'joueur-lanterne-saison', address: '#/joueur/lanterne/saison-2' },
  {
    name: 'joueur-lanterne-historique',
    address: '#/joueur/lanterne',
    only: '#histo',
    open: async (page) => {
      await click('#histo details.s > summary')(page);
      await click('#histo details.s details.g > summary')(page);
    },
  },
  { name: 'joueur-vigie-carriere', address: '#/joueur/vigie' },
  { name: 'joueur-mousse-carriere', address: '#/joueur/mousse' },
  { name: 'saison-en-cours', address: '#/saisons/saison-3' },
  {
    name: 'saison-classement-cartes',
    address: '#/saisons/saison-3',
    only: '#clas',
    open: click('[data-k="sv"][data-v="Cartes"]'),
  },
  { name: 'saison-terminee', address: '#/saisons/saison-2' },
  { name: 'saison-debut', address: '#/saisons/saison-4', when: NEW_SEASON },
  { name: 'comparer', address: '#/comparer/vigie/lanterne' },
  {
    name: 'fenetre-recherche',
    address: '#/',
    dialog: '#find',
    open: async (page) => {
      await click('#sb')(page);
      await page.locator('#gq').fill('ma');
    },
  },
  {
    name: 'fenetre-inscription',
    address: '#/',
    as: 'Vigie',
    dialog: '#reg',
    open: click('[data-reg]'),
  },
  {
    name: 'fenetre-connexion',
    address: '#/',
    as: VISITOR,
    dialog: '#reg',
    open: click('[data-login]'),
  },
  {
    name: 'fenetre-personnalisation',
    address: '#/joueur/lanterne',
    dialog: '#perso',
    open: click('[data-perso]'),
  },
];

/** Attend toutes les images, même hors de l'écran, et rend l'adresse de celles qui manquent. */
const missingImages = (page) =>
  page.evaluate(async () => {
    const images = [...document.images];
    for (const image of images) image.loading = 'eager';
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
    return images.filter((image) => image.naturalWidth === 0).map((image) => image.src);
  });

const browser = await chromium.launch();
let failures = 0;
for (const { name: folder, ...viewport } of VIEWPORTS) {
  const directory = join(mockup, 'screens', folder);
  mkdirSync(directory, { recursive: true });
  // Un seul contexte par largeur : les images déjà lues ne se retéléchargent pas.
  const context = await browser.newContext({
    viewport,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    reducedMotion: 'reduce',
  });
  for (const screen of SCREENS) {
    const problems = [];
    const page = await context.newPage();
    page.on('pageerror', (error) => problems.push(`la page a planté : ${error.message}`));
    page.on('requestfailed', (request) => problems.push(`adresse en échec : ${request.url()}`));
    page.on('response', (response) => {
      if (response.status() >= 400) problems.push(`${response.status()} : ${response.url()}`);
    });

    await page.goto(mockupUrl + screen.address);
    if (screen.as !== undefined) await page.selectOption('#dw', screen.as);
    if (screen.when !== undefined) await page.selectOption('#ds', screen.when);
    await screen.open?.(page);
    await page.evaluate(() => document.fonts.ready);
    problems.push(...(await missingImages(page)).map((image) => `image manquante : ${image}`));
    await page.waitForLoadState('networkidle');

    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    if (contentWidth > viewport.width) problems.push(`la page déborde : ${contentWidth} px`);
    if (screen.dialog !== undefined && !(await page.locator(screen.dialog).isVisible())) {
      problems.push('la fenêtre ne s’est pas ouverte');
    }

    const photo = {
      path: join(directory, `${screen.name}.jpg`),
      type: 'jpeg',
      quality: 42,
      animations: 'disabled',
    };
    if (screen.dialog === undefined) {
      // Une fenêtre aussi haute que la page : la barre du bas reste en bas, le fond va jusqu'au bout.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: viewport.width, height });
    }
    if (screen.until !== undefined) {
      const { y, height } = await page.locator(screen.until).boundingBox();
      photo.clip = { x: 0, y: 0, width: viewport.width, height: Math.ceil(y + height) };
    }
    await (screen.only === undefined ? page : page.locator(screen.only)).screenshot(photo);
    await page.close();

    console.log(`${problems.length === 0 ? 'ok   ' : 'ÉCHEC'} ${folder}/${screen.name}`);
    for (const problem of problems) console.error(`      ${problem}`);
    failures += problems.length;
  }
  await context.close();
}
await browser.close();
if (failures > 0) process.exit(1);
