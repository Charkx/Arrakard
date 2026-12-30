import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { press } from '#support/press.ts';
import {
  aSearchableEdition,
  aSearchablePlayer,
  aSearchableTeam,
  goBack,
  goTo,
  openSite,
  type SiteData,
} from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const QUICK_SEARCH: NonNullable<SiteData['quickSearch']> = {
  players: [
    aSearchablePlayer({ playerId: 'p-matelot', nickname: 'Matelot', role: 'JGL', rating: 78 }),
    aSearchablePlayer({ playerId: 'p-hauban', nickname: 'Hauban' }),
  ],
  teams: [aSearchableTeam({ teamId: 't-2', tag: 'MAR', name: 'Marées' })],
  editions: [
    aSearchableEdition({ editionId: 'e-2', name: 'Ligue des Marées', date: '2026-12-04' }),
  ],
};

/** Ouvre la recherche depuis une page, et rend sa fenêtre. */
async function openSearch(data: SiteData = { quickSearch: QUICK_SEARCH }) {
  openSite('/how-it-works', data);
  press(screen.getByRole('button', { name: 'Rechercher' }));
  return within(await screen.findByRole('dialog', { name: 'Rechercher' }));
}

type Window = Awaited<ReturnType<typeof openSearch>>;

const type = (window: Window, text: string) => {
  fireEvent.change(window.getByRole('searchbox', { name: 'Rechercher' }), {
    target: { value: text },
  });
};

describe('la recherche rapide', () => {
  it('montre les joueurs, les équipes et les événements trouvés, chacun avec sa page', async () => {
    const window = await openSearch();
    type(window, 'MA');

    await window.findByRole('heading', { name: 'Joueurs' });
    expect(window.getAllByRole('heading').map((title) => title.textContent)).toEqual([
      'Joueurs',
      'Équipes',
      'Événements',
    ]);
    expect(window.getAllByRole('link')).toHaveLength(3);
    for (const [name, page] of [
      ['Matelot Jungle · Saison 3 78', '/player/p-matelot'],
      ['Marées', '/team/t-2'],
      ['Ligue des Marées 4 décembre 2026', '/event/e-2'],
    ] as const) {
      expect(window.getByRole('link', { name }).getAttribute('href')).toBe(page);
    }
  });

  it('dit ce qui se cherche tant que rien n’est tapé, puis si rien ne correspond', async () => {
    const window = await openSearch();
    await window.findByText('Un joueur, une équipe ou un événement.');

    type(window, 'zzz');

    expect(window.getByRole('status').textContent).toBe('Rien ne correspond.');
  });

  it('annonce à un lecteur d’écran le nombre de résultats', async () => {
    const window = await openSearch();
    await window.findByRole('status');

    type(window, 'ma');

    expect(window.getByRole('status').textContent).toBe('3 résultats');
  });

  it('dit combien de résultats ne se montrent pas, à l’écran et au lecteur d’écran', async () => {
    const players = Array.from({ length: 8 }, (_, i) =>
      aSearchablePlayer({ nickname: `Matelot ${String(i)}` }),
    );
    const window = await openSearch({ quickSearch: { ...QUICK_SEARCH, players } });
    await window.findByRole('status');

    type(window, 'mat');

    expect(window.getAllByRole('link')).toHaveLength(6);
    expect(window.getByText('Et 2 autres : précise ta recherche.')).toBeDefined();
    expect(window.getByRole('status').textContent).toBe(
      '8 résultats, 6 affichés. Précise ta recherche.',
    );
  });

  it('attend les noms, puis montre ce qui était déjà tapé', async () => {
    let answer: (() => void) | undefined;
    const window = await openSearch({
      source: {
        loadQuickSearch: () =>
          new Promise((resolve) => {
            answer = () => {
              resolve({ teams: [], editions: [], players: [aSearchablePlayer()] });
            };
          }),
      },
    });
    type(window, 'lan');
    expect(window.getByRole('status').textContent).toBe('Chargement…');

    act(() => answer?.());

    expect(await window.findByRole('link', { name: /^Lanterne/ })).toBeDefined();
  });

  it('dit que les noms n’ont pas pu être lus, et les relit', async () => {
    let attempts = 0;
    const window = await openSearch({
      source: {
        loadQuickSearch: () =>
          ++attempts === 1
            ? Promise.reject(new Error('Base injoignable'))
            : Promise.resolve({ teams: [], editions: [], players: [aSearchablePlayer()] }),
      },
    });
    type(window, 'lan');
    expect((await window.findByRole('alert')).textContent).toMatch(/^La recherche n’a pas pu/);

    press(window.getByRole('button', { name: 'Réessayer' }));

    expect(await window.findByRole('link', { name: /^Lanterne/ })).toBeDefined();
  });

  it('se ferme avec « Fermer »', async () => {
    const window = await openSearch();

    press(window.getByRole('button', { name: 'Fermer' }));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('se ferme avec Échap', async () => {
    await openSearch();

    fireEvent.keyDown(document.body, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('se ferme quand on clique à côté, pas quand on clique dedans', async () => {
    const window = await openSearch();
    fireEvent.click(await window.findByRole('status'));
    expect(screen.queryByRole('dialog')).not.toBeNull();

    fireEvent.click(screen.getByRole('dialog'));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('mène à la page du résultat choisi, et se ferme', async () => {
    const window = await openSearch();
    type(window, 'maree');

    press(await window.findByRole('link', { name: /^Ligue des Marées/ }));

    expect(screen.getByTestId('address').textContent).toBe('/event/e-2');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('se ferme avec le bouton Retour, et ne se rouvre pas toute seule', async () => {
    openSite('/how-it-works');
    goTo('/patch-notes');
    press(screen.getByRole('button', { name: 'Rechercher' }));
    await screen.findByRole('dialog');

    goBack();
    expect(screen.queryByRole('dialog')).toBeNull();

    goTo('/patch-notes');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('ouvre le premier résultat avec Entrée', async () => {
    const window = await openSearch();
    type(window, 'ma');
    await window.findByRole('heading', { name: 'Joueurs' });

    fireEvent.submit(window.getByRole('search'));

    expect(screen.getByTestId('address').textContent).toBe('/player/p-matelot');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('reste ouverte avec Entrée quand rien ne correspond', async () => {
    const window = await openSearch();
    type(window, 'zzz');
    await window.findByText('Rien ne correspond.');

    fireEvent.submit(window.getByRole('search'));

    expect(screen.getByTestId('address').textContent).toBe('/how-it-works');
    expect(screen.queryByRole('dialog')).not.toBeNull();
  });
});
