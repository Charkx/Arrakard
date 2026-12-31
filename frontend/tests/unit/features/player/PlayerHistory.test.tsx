import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HistorySeries, OpenedGame } from '#src/features/player/history.ts';
import { retryButton } from '#support/page-states.ts';
import { press } from '#support/press.ts';
import {
  aHistoryGame,
  aHistorySeries,
  aProfile,
  goBack,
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

const LEAGUE = {
  editionId: 'e-2',
  editionName: 'Ligue des Marées',
  editionType: 'league_div2',
  editionDate: '2026-12-04',
  team: 'Les Phares',
} as const;

/** Une BO3 de ligue gagnée 2–1 contre Vent du Sud. */
const SERIES = aHistorySeries({
  ...LEAGUE,
  opponent: 'Vent du Sud',
  score: [2, 1],
  result: 'win',
  matchday: 2,
  bestOf: 3,
  isSingle: false,
  games: [
    aHistoryGame({
      ...LEAGUE,
      matchId: 'l-1',
      teamA: 'Vent du Sud',
      teamB: 'Les Phares',
      champion: 'Maokai',
      kills: 6,
      deaths: 1,
    }),
    aHistoryGame({ ...LEAGUE, matchId: 'l-2', number: 2, result: 'loss', kills: 0, deaths: 5 }),
    aHistoryGame({ ...LEAGUE, matchId: 'l-3', number: 3, kills: 2, deaths: 2 }),
  ],
});
const SINGLE = aHistorySeries();

const OPENED: OpenedGame = {
  players: {
    teamA: 'VNT',
    teamB: 'PHA',
    winnerTeam: 'PHA',
    lines: [
      {
        role: 'JGL',
        a: { ...aHistoryGame(), playerId: 'p-drisse', nickname: 'Drisse', result: 'loss' },
        b: { ...aHistoryGame(), playerId: 'p-lanterne', nickname: 'Lanterne' },
      },
    ],
  },
  tiers: new Map([['p-drisse', 'gold']]),
};

const open = (
  history: readonly HistorySeries[] | 'fails',
  { query = '', ...site }: SiteData & { readonly query?: string } = {},
) =>
  openSite(`/player/p-lanterne${query}`, {
    players: { 'p-lanterne': { profile: aProfile(), matches: [] } },
    histories: history === 'fails' ? 'fails' : { 'p-lanterne': history },
    ...site,
  });
const section = () => screen.findByRole('region', { name: 'Historique' });
/** Les lignes de premier niveau, telles qu'on les lit. */
const lines = async () => {
  const list = await within(await section()).findByRole('list', { name: /^Parties/ });
  return [...list.children].map((line) =>
    (line.querySelector('button')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
  );
};
const lineButton = async (name: RegExp) => within(await section()).findByRole('button', { name });
/** Le bilan, au-dessus de la liste. */
const summary = async () => {
  await lines();
  return (await section()).querySelector('[aria-live]')?.textContent.replace(/\s+/g, ' ');
};
const address = () => screen.getByTestId('address').textContent;

/** Tant de matchs simples d'In House, du plus récent au plus ancien. */
const manyGames = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    aHistorySeries({
      opponent: `Équipe ${String(i + 1)}`,
      games: [aHistoryGame({ matchId: `m-${String(i + 1)}` })],
    }),
  );

describe('l’historique d’un joueur', () => {
  it('termine la page : résultat, champion, score, KDA et événement de chaque série', async () => {
    open([SERIES, SINGLE]);

    const [series, single] = await lines();

    expect(series).toContain('Victoire');
    expect(series).toContain('2 – 1 contre Vent du Sud');
    expect(series).toContain('BO3 · Journée 2 · Ligue des Marées, 4 déc. 2026');
    expect(series).toContain('8 / 8 / 24');
    expect(series).toContain('4,0 KDA');
    expect(series).toContain('3 manches');
    expect(single).toContain('contre Zaun');
    expect(single).toContain('ArrakIn House #5, 21 nov. 2026 · avec Noxus');
    expect(single).toContain('Sejuani');
    expect(single).toContain('9 / 4 / 8');
    expect(single).toContain('32 min');
    const regions = screen.getAllByRole('heading', { level: 2 });
    expect(regions.at(-1)?.textContent).toBe('Historique');
  });

  it('ouvre une série sur ses manches, et une manche sur ses dix joueurs', async () => {
    open([SERIES], { historyGames: { 'l-1': OPENED } });
    const toggle = await lineButton(/contre Vent du Sud/);
    expect(screen.queryByRole('button', { name: /Manche 1/ })).toBeNull();

    press(toggle);

    expect((await lineButton(/contre Vent du Sud/)).getAttribute('aria-expanded')).toBe('true');
    press(await lineButton(/Manche 1/));
    const [won, lost] = await screen.findAllByRole('table');
    expect(won?.getAttribute('aria-label')).toBe('Les Phares · Victoire');
    expect(lost?.getAttribute('aria-label')).toBe('Vent du Sud · Défaite');
    const [, own] = within(won ?? document.body).getAllByRole('row');
    expect(own?.className).toBe('ak-game-highlighted');

    press(await lineButton(/contre Vent du Sud/));
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('ouvre un match simple tout de suite sur ses dix joueurs', async () => {
    open([SINGLE], { historyGames: { 'm-1': OPENED } });

    press(await lineButton(/contre Zaun/));

    expect(await screen.findAllByRole('table')).toHaveLength(2);
  });

  it('mène de chaque ligne à la série dans son événement', async () => {
    open([SERIES, SINGLE], { historyGames: { 'm-1': OPENED } });

    press(await lineButton(/contre Vent du Sud/));
    press(await lineButton(/contre Zaun/));

    const series = await screen.findByRole('link', {
      name: 'Voir la série dans Ligue des Marées',
    });
    expect(series.getAttribute('href')).toBe('/event/e-2?match=l-1');
    const single = screen.getByRole('link', { name: 'Voir le match dans ArrakIn House #5' });
    expect(single.getAttribute('href')).toBe('/event/e-1?match=m-1');
  });

  it('nomme la finale d’une In House', async () => {
    open([{ ...SERIES, editionType: 'inhouse', round: 'grandFinal', matchday: null }]);

    const [final] = await lines();

    expect(final).toContain('BO3 · Finale · Ligue des Marées');
  });

  it('dit une série inachevée, sans format s’il est inconnu', async () => {
    open([{ ...SERIES, result: null, bestOf: null }]);

    const [unfinished] = await lines();

    expect(unfinished).toContain('Inachevée');
    expect(unfinished).not.toContain('BO');
  });

  it('se lit même si une partie ouverte ne se charge pas, et la relit', async () => {
    let isDown = true;
    open([SINGLE], {
      source: {
        loadHistoryGame: () =>
          isDown ? Promise.reject(new Error('Panne')) : Promise.resolve(OPENED),
      },
    });
    press(await lineButton(/contre Zaun/));

    isDown = false;
    fireEvent.click(await retryButton());

    expect(await screen.findAllByRole('table')).toHaveLength(2);
  });

  it('dit qu’il n’a pas pu être lu, sans gêner le reste de la page', async () => {
    open('fails');

    expect(await within(await section()).findByRole('alert')).toBeDefined();
    expect(screen.getByRole('tab', { name: 'Note' })).toBeDefined();
  });

  it('existe aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    open([SERIES]);

    const history = await screen.findByRole('region', { name: 'Match history' });

    const line = await within(history).findByRole('button', { name: /vs Vent du Sud/ });
    expect(line.textContent).toContain('Win');
    expect(line.textContent).toContain('BO3 · Day 2 · Ligue des Marées, 4 Dec 2026');
    expect(line.textContent).toContain('3 games');
    expect(line.textContent).toContain('4.0 KDA');
  });
});

describe('le KDA au dixième', () => {
  /** 17 / 11 = 1,545… : arrondi d'abord au centième, il deviendrait 1,6. */
  const TIGHT = { kills: 10, deaths: 11, assists: 7 };

  it('part de la valeur exacte dans le bilan et sur chaque ligne', async () => {
    open([aHistorySeries({ games: [aHistoryGame(TIGHT)] })]);

    expect(await summary()).toBe('1 partie · 1,5 KDA');
    expect((await lines())[0]).toContain('1,5 KDA');
  });

  it('part de la valeur exacte pour les dix joueurs d’une partie', async () => {
    const [line] = OPENED.players.lines;
    if (line?.a === undefined) throw new Error('La ligne de la partie manque.');
    open([SINGLE], {
      historyGames: {
        'm-1': {
          ...OPENED,
          players: { ...OPENED.players, lines: [{ ...line, a: { ...line.a, ...TIGHT } }] },
        },
      },
    });

    press(await lineButton(/contre Zaun/));

    const row = (await screen.findByText('Drisse')).closest('tr');
    expect(within(row as HTMLElement).getByRole('cell', { name: '1,5' })).toBeDefined();
  });
});

describe('avec peu de données', () => {
  it('d’une seule soirée, compte les parties sans bilan de victoires', async () => {
    open(manyGames(3));

    expect(await summary()).toBe('3 parties · 4,3 KDA');
    expect(screen.queryByRole('navigation', { name: 'Pages' })).toBeNull();
  });

  it('absent cette saison et sans équipe, garde ses anciennes parties', async () => {
    open([SINGLE], {
      players: {
        'p-lanterne': {
          profile: aProfile({ season: null, teamTag: null, teamName: null }),
          matches: [],
        },
      },
    });

    expect(await lines()).toHaveLength(1);
    expect(await summary()).toBe('1 partie · 4,3 KDA');
  });

  it('sans partie, le dit, sans filtre', async () => {
    open([]);

    const history = await section();
    await within(history).findByText('Aucun match enregistré pour ce joueur.');
    expect(within(history).queryByRole('combobox')).toBeNull();
  });
});

describe('filtrer et paginer l’historique', () => {
  it('filtre par type, avec le bilan qui suit, et l’écrit dans l’adresse', async () => {
    open([SERIES, ...manyGames(4)]);
    const types = await screen.findByRole('group', { name: 'Type d’événement' });
    expect(within(types).getAllByRole('button')).toHaveLength(3);
    expect(await summary()).toBe('7 parties · 6 V – 1 D · 4,2 KDA');

    fireEvent.click(within(types).getByRole('button', { name: 'Ligue' }));

    expect(await lines()).toHaveLength(1);
    expect(await summary()).toBe('3 parties · 2 V – 1 D · 4,0 KDA');
    expect(address()).toBe('/player/p-lanterne?type=league');
  });

  it('filtre par champion : le bilan ne compte que ses parties', async () => {
    open([SERIES, ...manyGames(4)]);
    const champion = await screen.findByRole('combobox', { name: 'Champion' });
    expect(
      within(champion)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Tous', 'Sejuani', 'Maokai']);

    fireEvent.change(champion, { target: { value: 'Maokai' } });

    expect(await lines()).toHaveLength(1);
    expect(await summary()).toBe('1 partie · 1 V – 0 D · 14,0 KDA');
    expect(address()).toBe('/player/p-lanterne?champion=Maokai');
  });

  it('dit quand rien ne correspond', async () => {
    open([SERIES, SINGLE], { query: '?type=inhouse&champion=Maokai' });

    expect(await screen.findByText('Aucune partie avec ces filtres.')).toBeDefined();
  });

  it('montre huit séries par page, et un filtre revient à la première', async () => {
    open([SERIES, ...manyGames(17)]);
    const pages = await screen.findByRole('navigation', { name: 'Pages' });
    expect(
      within(pages)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Précédent', '1', '2', '3', 'Suivant']);
    expect(await lines()).toHaveLength(8);

    fireEvent.click(within(pages).getByRole('button', { name: '3' }));

    expect(await lines()).toHaveLength(2);
    expect(address()).toBe('/player/p-lanterne?page=3');
    expect(within(pages).getByRole('button', { name: '3' }).getAttribute('aria-current')).toBe(
      'page',
    );
    // Au clavier et au lecteur d'écran, la lecture reprend au début de la liste.
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Parties, page 3 sur 3');

    fireEvent.click(screen.getByRole('button', { name: 'In House' }));
    expect(address()).toBe('/player/p-lanterne?type=inhouse');
  });

  it.each(['0', '99', 'abc'])('une page « %s » mène à une page qui existe', async (page) => {
    open(manyGames(9), { query: `?page=${page}` });

    expect((await lines()).length).toBeGreaterThan(0);
  });

  it('garde ses filtres quand on change d’onglet', async () => {
    open([SERIES, SINGLE], { query: '?type=league' });

    fireEvent.click(await screen.findByRole('tab', { name: 'Statistiques' }));

    expect(address()).toBe('/player/p-lanterne?type=league&tab=statistics');
  });

  it('garde l’onglet quand on filtre', async () => {
    open([SERIES, SINGLE], { query: '?type=league&tab=statistics' });

    fireEvent.click(await screen.findByRole('button', { name: 'Tout' }));

    expect(address()).toBe('/player/p-lanterne?tab=statistics');
  });

  it('Retour retrouve la page, les filtres et les lignes ouvertes', async () => {
    open(manyGames(17), { historyGames: { 'm-10': OPENED } });
    fireEvent.click(await screen.findByRole('button', { name: 'In House' }));
    fireEvent.click(await screen.findByRole('button', { name: '2' }));
    press(await lineButton(/contre Équipe 10/));
    fireEvent.click(await screen.findByRole('link', { name: /^Voir le match/ }));
    await waitFor(() => {
      expect(address()).toBe('/event/e-1?match=m-10');
    });

    goBack();

    expect((await lineButton(/contre Équipe 10/)).getAttribute('aria-expanded')).toBe('true');
    expect(address()).toBe('/player/p-lanterne?type=inhouse&page=2');
    expect(await screen.findAllByRole('table')).toHaveLength(2);
  });
});
