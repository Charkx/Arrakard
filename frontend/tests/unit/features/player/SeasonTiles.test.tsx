import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayedMatch, PlayerSeason, WonTitle } from '#src/features/player/player.ts';
import { aBadge, aMatch, aProfile, openSite, type PlayerPageDraft } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const season = aProfile().season;
if (season === null) throw new Error('La fiche de test a une saison.');

const aTeam = (id: string, tag: string, name: string) => ({
  id,
  tag,
  name,
  color: null,
  divisions: [],
  archived: false,
});
const SPRING: WonTitle = {
  editionId: 'e-0',
  name: 'Ligue de printemps',
  seasonId: 's-1',
  teamTag: 'MAR',
};

/** Ses débuts en saison 1 avec Marées, un titre gagné, puis deux parties en saison 3, en cours. */
const FIRST = { editionId: 'e-0', editionName: 'Ligue de printemps', editionDate: '2025-03-14' };
const MATCHES: readonly PlayedMatch[] = [
  aMatch({ ...FIRST, matchId: 'm-0', seasonId: 's-1', team: 'MAR', champion: 'Vi' }),
  aMatch({ matchId: 'm-1', champion: 'Vi', kills: 9, deaths: 0, assists: 13 }),
  aMatch({ matchId: 'm-2', champion: 'Vi', result: 'loss', kills: 14, deaths: 9, assists: 1 }),
  aMatch({ matchId: 'm-3', champion: 'Ahri', result: 'loss', kills: 0, deaths: 5, assists: 0 }),
];
/** De la plus récente à la première. */
const SEASONS: readonly PlayerSeason[] = [
  {
    seasonId: 's-3',
    name: 'Saison 3',
    rating: season,
    ranking: { position: { rank: 3, rankedCount: 20 }, players: new Map() },
  },
  {
    seasonId: 's-1',
    name: 'Saison 1',
    rating: { ...season, rating: 71, tier: 'silver' },
    ranking: { position: { rank: 1, rankedCount: 12 }, players: new Map() },
  },
];
const page = (overrides: Partial<PlayerPageDraft> = {}): PlayerPageDraft => ({
  profile: aProfile(),
  matches: MATCHES,
  seasons: SEASONS,
  badges: [aBadge({ editionId: 'e-1', kind: 'attendee' })],
  teams: [aTeam('t-PHA', 'PHA', 'Les Phares'), aTeam('t-MAR', 'MAR', 'Marées')],
  story: {
    titles: [SPRING],
    lineups: [],
  },
  ...overrides,
});

const open = async (query = '', data = page()) => {
  openSite(`/player/p-lanterne${query}`, { players: { 'p-lanterne': data } });
  await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
};
describe('« Ses saisons »', () => {
  const seasonTiles = () =>
    within(screen.getByRole('region', { name: 'Ses saisons' })).getAllByRole('listitem');
  const details = (tile: HTMLElement | undefined) =>
    [...(tile?.querySelectorAll('p') ?? [])].map((p) => p.textContent.replace(/\s/g, ' '));

  it('vont de la première à la dernière, et mènent chacune à sa page', async () => {
    await open();

    expect(
      seasonTiles().map((tile) => {
        const link = within(tile).getByRole('link');
        return [link.textContent, link.getAttribute('href')];
      }),
    ).toEqual([
      ['Saison 1', '/player/p-lanterne?season=s-1'],
      ['Saison 3', '/player/p-lanterne?season=s-3'],
    ]);
  });

  it('disent l’équipe d’alors, les parties, le rang et le titre gagné', async () => {
    await open();

    const [first, last] = seasonTiles();
    expect(details(first)).toEqual([
      'MARMarées',
      '1 partie, 1 victoire',
      '1er sur 12',
      'Titre gagné : Ligue de printemps',
    ]);
    expect(details(last)).toEqual(['PHALes Phares', '3 parties, 1 victoire', '3e sur 20']);
    expect(first?.querySelector('.pch-ovr')?.textContent).toBe('71');
  });

  it('ne montrent le titre et les badges choisis que sur la carte d’aujourd’hui', async () => {
    const customization = {
      look: { title: 'shadowblade' as const, background: null },
      chosenBadges: ['executioner'],
      mainRiotId: null,
      career: {
        games: 90,
        wins: 60,
        kills: 900,
        deaths: 90,
        assists: 900,
        roles: ['JGL' as const],
        teams: ['PHA'],
        eventMvps: 5,
        seasonRating: season,
      },
    };
    await open('', page({ customization, badges: [aBadge()] }));

    const [first, last] = seasonTiles();
    expect(first?.querySelector('.pch-title')).toBeNull();
    expect(first?.textContent).not.toContain('Bourreau');
    expect(last?.querySelector('.pch-title')).not.toBeNull();
    expect(last?.querySelectorAll('.pch-badges svg').length).toBeGreaterThan(0);
  });

  it.each([
    ['où il n’est pas classé', { position: null, players: new Map() }],
    ['dont le classement ne se lit pas', undefined],
  ])('taisent le rang d’une saison %s', async (_case, ranking) => {
    await open('', page({ seasons: SEASONS.map((s) => ({ ...s, ranking })) }));

    expect(details(seasonTiles()[1])).toEqual(['PHALes Phares', '3 parties, 1 victoire']);
  });

  it('ne gardent pas les filtres de l’historique, comme les liens de la bannière', async () => {
    await open('?type=league');

    const links = within(screen.getByRole('region', { name: 'Ses saisons' })).getAllByRole('link');
    expect(links[0]?.getAttribute('href')).toBe('/player/p-lanterne?season=s-1');
  });

  it('ne paraissent ni sous une saison, ni pour qui n’en a joué qu’une', async () => {
    await open('?season=s-3');
    expect(screen.queryByRole('region', { name: 'Ses saisons' })).toBeNull();

    cleanup();
    await open('', page({ seasons: SEASONS.slice(0, 1) }));
    expect(screen.queryByRole('region', { name: 'Ses saisons' })).toBeNull();
  });
});
