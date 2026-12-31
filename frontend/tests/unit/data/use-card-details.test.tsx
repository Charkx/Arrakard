import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource } from '#src/data/data-source.ts';
import type { EditionMatch } from '#src/features/edition/edition.ts';
import type { CardDetails } from '#src/shared/components/PlayerCard.tsx';
import {
  anEntry,
  aPermanentTeam,
  anUpcomingInhouse,
  aSeasonCard,
  aSeasonPage,
  aTeam,
  openSite,
  SEASON_2,
  type SiteData,
} from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const PLAYER = { playerId: 'p-1', nickname: 'Amarre' };

/** Une finale gagnée par Amarre, réduite à une ligne de rôle. */
const A_FINAL: EditionMatch = {
  matchId: 'm-1',
  matchNumber: 1,
  matchday: null,
  isFinal: true,
  durationSeconds: 1865,
  winnerTeam: 'Demacia',
  mvp: null,
  teamA: 'Demacia',
  teamB: 'Targon',
  lines: [
    {
      role: 'TOP',
      a: { ...PLAYER, champion: 'Ornn', result: 'win', kills: 3, deaths: 1, assists: 7 },
      b: null,
    },
  ],
};

const TEAMS = [aPermanentTeam()];
const OPEN_SEASON = { ...SEASON_2, seasonId: 's-3', name: 'Saison 3', closed: false };

/** Les cinq pages, chacune avec la carte d'Amarre. */
const PAGES: readonly (readonly [string, string, SiteData])[] = [
  ['de l’accueil', '/', { home: { players: [anEntry(PLAYER)], teamColors: TEAMS } }],
  [
    'du podium de la saison',
    '/seasons',
    {
      seasonPage: aSeasonPage({
        season: OPEN_SEASON,
        players: [anEntry(PLAYER)],
        teamColors: TEAMS,
      }),
    },
  ],
  [
    'des titulaires d’une équipe',
    '/team/t-1',
    {
      teams: {
        't-1': aTeam({
          roster: [{ ...PLAYER, status: 'starter', card: { ...aSeasonCard(PLAYER), role: 'TOP' } }],
        }),
      },
    },
  ],
  [
    'de l’équipe championne d’une édition',
    '/event/e-1',
    {
      editions: {
        'e-1': {
          ...anUpcomingInhouse({
            editionId: 'e-1',
            date: '2026-02-09',
            hasPublishedResults: true,
            hasPublishedFinal: true,
          }),
          matches: [A_FINAL],
          cards: [aSeasonCard(PLAYER)],
          teamColors: TEAMS,
        },
      },
    },
  ],
  [
    'des participants d’un événement externe',
    '/event/e-1',
    {
      editions: {
        'e-1': {
          ...anUpcomingInhouse({ editionId: 'e-1', type: 'external_lan', date: '2026-02-09' }),
          participants: [PLAYER],
          cards: [aSeasonCard(PLAYER)],
          teamColors: TEAMS,
        },
      },
    },
  ],
];

const DETAILS: CardDetails = {
  champions: ['Ornn', 'Gnar', 'Ashe'],
  title: 'rookie',
  background: 'void',
  badges: [{ kind: 'champion', count: 1 }],
};

/** La carte d'Amarre, une fois la page affichée. */
async function theCard() {
  const link = await screen.findByRole('link', { name: 'Voir le profil de Amarre' });
  const card = link.querySelector('.pch-frame');
  if (!card) throw new Error('La page ne montre pas la carte.');
  return card;
}

/** Laisse finir ce que la page lit encore. */
const settled = () => act(() => new Promise((resolve) => setTimeout(resolve)));

const championsOf = (card: Element) =>
  [...card.querySelectorAll('.pch-champ-img')].map((icon) => icon.getAttribute('alt'));

describe.each(PAGES)('les cartes %s', (_page, address, data) => {
  it('montrent les champions, le titre, le fond et les badges du joueur', async () => {
    openSite(address, { ...data, cardDetails: { 'p-1': DETAILS } });

    const card = await theCard();
    await waitFor(() => {
      expect(championsOf(card)).toEqual(['Ornn', 'Gnar', 'Ashe']);
    });
    expect(card.querySelector('.pch-title')?.textContent).toBe('Recrue');
    expect(card.getAttribute('data-background')).toBe('void');
    expect(card.querySelector('.pch-badges')?.textContent).toBe('Champion');
  });

  it('montrent l’équipe et la saison, sans effet animé', async () => {
    openSite(address, data);

    const card = await theCard();

    expect(card.querySelector('.ak-crest')?.textContent).toBe('PHA');
    expect(card.querySelector('.pch-team-name')?.textContent).toBe('Les Phares');
    expect(card.querySelector('.pch-season')?.textContent).toBe('Saison 3');
    expect(card.classList).toContain('pch-static');
  });

  it('restent propres pour un joueur sans choix ni champion', async () => {
    openSite(address, { ...data, cardDetails: { 'p-1': { champions: [], title: null } } });

    const card = await theCard();
    await settled();

    expect(card.querySelectorAll('.pch-champ, .pch-title')).toHaveLength(0);
    expect(card.hasAttribute('data-background')).toBe(false);
  });

  it.each([
    ['échoue', { cardDetails: 'fails' }],
    [
      'se fait attendre',
      { source: { loadCardDetails: () => new Promise<never>(() => undefined) } },
    ],
  ] satisfies [string, SiteData][])(
    's’affichent sans titre ni fond quand leur lecture %s',
    async (_case, broken) => {
      openSite(address, { ...data, ...broken });

      const card = await theCard();
      await settled();

      expect(card.textContent).toContain('Amarre');
      expect(card.querySelectorAll('.pch-champ, .pch-title')).toHaveLength(0);
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );
});

describe.each(PAGES.filter(([, address]) => address === '/event/e-1'))(
  'dans une saison close, les cartes %s',
  (_page, address, data) => {
    it('montrent les champions et les badges de cette saison, sans le titre ni le fond d’aujourd’hui', async () => {
      const edition = typeof data.editions === 'object' ? data.editions['e-1'] : undefined;
      if (!edition) throw new Error('Il faut une édition.');
      const past = { ...edition.edition, seasonId: 's-1', seasonClosed: true };
      openSite(address, {
        editions: { 'e-1': { ...edition, edition: past } },
        cardDetails: { 'p-1': DETAILS },
        seasonCardDetails: {
          's-1/p-1': { champions: ['Garen'], badges: [{ kind: 'lan', count: 1 }] },
        },
      });

      const card = await theCard();
      await waitFor(() => {
        expect(championsOf(card)).toEqual(['Garen']);
      });
      expect(card.querySelector('.pch-badges')?.textContent).toBe('En LAN');
      expect(card.querySelector('.pch-title')).toBeNull();
      expect(card.hasAttribute('data-background')).toBe(false);
    });
  },
);

describe('les cartes d’une saison, d’un rôle à l’autre', () => {
  it('gardent ce qu’elles montraient pendant la nouvelle lecture', async () => {
    const top = anEntry({ ...PLAYER, role: 'TOP', games: 1 });
    const mid = anEntry({ playerId: 'p-2', nickname: 'Écume', role: 'MID', games: 1 });
    // Les deux cartes se lisent ; celle du seul Amarre se fait attendre.
    const loadCardDetails = vi.fn<DataSource['loadCardDetails']>((ids) =>
      ids.length === 1
        ? new Promise(() => undefined)
        : Promise.resolve(new Map([['p-1', DETAILS]])),
    );
    // Trop peu de parties pour le podium : chaque joueur n'a qu'une carte sur la page.
    openSite('/seasons?view=cards', {
      seasonPage: aSeasonPage({ season: OPEN_SEASON, players: [top, mid] }),
      source: { loadCardDetails },
    });
    const card = await theCard();
    await waitFor(() => {
      expect(championsOf(card)).toHaveLength(3);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Top' }));
    await waitFor(() => {
      expect(loadCardDetails).toHaveBeenLastCalledWith(['p-1']);
    });

    expect(championsOf(await theCard())).toEqual(['Ornn', 'Gnar', 'Ashe']);
  });
});
