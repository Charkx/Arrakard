import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { App } from '#src/App.tsx';
import type { DataSource } from '#src/data/data-source.ts';
import { DataProvider } from '#src/data/DataContext.tsx';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import '#src/styles.css';
import { inMemorySource, NOBODY } from '#support/site-data.ts';
import {
  DEMO_ACCOUNTS,
  DEMO_ADMIN,
  DEMO_ADMINS,
  DEMO_HOMES,
  DEMO_LIVE,
  DEMO_ORIGIN_FORMULA,
  DEMO_SEASONS,
  DEMO_SITE,
} from './demo-site.ts';

// Le vrai site, sur des données inventées. L'adresse à ouvrir est dans `?page=`,
// le compte connecté dans `?account=`. L'accueil et l'admin ont plusieurs états :
// `/?home=…`, `/admin?drafts=…`. `?data=attente` : la base ne répond jamais ; `panne` : elle refuse ;
// `inscrits-attente` et `inscrits-panne` : seuls les inscrits ne se lisent pas.
// `bilan-panne` : le bilan de saison ne se lit pas.
// `sans-note-de-patch` : la formule est celle d'origine.
// `lente` : chaque lecture prend une seconde. `retenue` : tant que la page porte `data-hold-reads`,
// une lecture attend l'événement `release-reads`.
// Servi à une vraie adresse du site (`scroll.spec.ts`), il suit celle du navigateur : ses
// boutons Retour et Avancer marchent.
const params = new URLSearchParams(location.search);
const hasRealAddress = !location.pathname.startsWith('/tests/visual/');
const page = params.get('page') ?? '/';
const auth = DEMO_ACCOUNTS[params.get('account') ?? ''] ?? NOBODY;

const pageParams = new URL(page, location.origin).searchParams;
const home = pageParams.get('home') ?? 'inhouse';
const admin = DEMO_ADMINS[pageParams.get('drafts') ?? ''] ?? DEMO_ADMIN;

/** Sans identifiant, la saison en cours. */
const seasonPageOf = (seasonId: string | null) => {
  const shown = DEMO_SEASONS[seasonId ?? 's-3'];
  if (shown === undefined) throw new Error(`Pas de saison inventée : ${String(seasonId)}`);
  return shown;
};

const site = inMemorySource({
  ...DEMO_SITE,
  home: DEMO_HOMES[home] ?? {},
  source: {
    loadLiveStatus: () => Promise.resolve(DEMO_LIVE[home] ?? []),
    loadSeasonPage: (seasonId) => Promise.resolve(seasonPageOf(seasonId)),
  },
});
const everyRead = (read: () => Promise<never>) =>
  Object.fromEntries(Object.keys(site).map((name) => [name, read])) as unknown as DataSource;
const waiting = (source: DataSource, wait: () => Promise<void>) =>
  Object.fromEntries(
    Object.entries(source).map(([name, read]) => [
      name,
      async (...args: never[]) => {
        await wait();
        return (read as (...args: never[]) => Promise<unknown>)(...args);
      },
    ]),
  ) as unknown as DataSource;
const untilReleased = () =>
  new Promise<void>((resolve) => {
    if (document.documentElement.dataset.holdReads === undefined) resolve();
    else
      addEventListener(
        'release-reads',
        () => {
          resolve();
        },
        { once: true },
      );
  });
const SOURCES: Readonly<Record<string, DataSource>> = {
  attente: everyRead(() => new Promise(() => undefined)),
  panne: everyRead(() => Promise.reject(new Error('Base injoignable'))),
  lente: waiting(site, () => new Promise((resolve) => setTimeout(resolve, 1000))),
  retenue: waiting(site, untilReleased),
  'sans-note-de-patch': inMemorySource(DEMO_ORIGIN_FORMULA),
  'bilan-panne': { ...site, loadSeasonReview: () => Promise.reject(new Error('Table absente')) },
  'inscrits-attente': { ...site, loadRegistrations: () => new Promise(() => undefined) },
  'inscrits-panne': {
    ...site,
    loadRegistrations: () => Promise.reject(new Error('Base injoignable')),
  },
};
const source = SOURCES[params.get('data') ?? ''] ?? site;

const root = document.getElementById('root');
if (!root) throw new Error('Élément #root introuvable.');

const app = (
  <I18nProvider>
    <DataProvider source={source} auth={auth} admin={admin}>
      <App />
    </DataProvider>
  </I18nProvider>
);

createRoot(root).render(
  hasRealAddress ? (
    <BrowserRouter>{app}</BrowserRouter>
  ) : (
    <MemoryRouter initialEntries={[page]}>{app}</MemoryRouter>
  ),
);
