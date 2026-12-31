import type { Tier } from '@arrakis/backend/domain';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LineupPlayer, SeasonRanking } from '#src/features/player/player.ts';
import { aMatch, aProfile, openSite, type PlayerPageDraft } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const rating = aProfile().season;
if (rating === null) throw new Error('La fiche de test a une saison.');

/** Un match de Lanterne, jungler, avec ces coéquipiers et ce jungler en face. */
const lineup = (
  matchId: string,
  mates: readonly string[],
  opponent: string,
  hasWon = true,
): LineupPlayer[] => {
  const line = (playerId: string, side: 'A' | 'B', role: LineupPlayer['role']): LineupPlayer => ({
    matchId,
    side,
    playerId,
    nickname: playerId === 'p-lanterne' ? 'Lanterne' : playerId,
    team: side,
    role,
    result: (side === 'A') === hasWon ? 'win' : 'loss',
  });
  return [
    line('p-lanterne', 'A', 'JGL'),
    ...mates.map((mate) => line(mate, 'A', mate === 'Hauban' ? 'TOP' : 'SUP')),
    line(opponent, 'B', 'JGL'),
    line('Écume', 'B', 'MID'),
  ];
};
const ranking = (...tiers: readonly (readonly [string, Tier])[]): SeasonRanking => ({
  position: null,
  tiers: new Map(tiers),
});

/** Trois parties en saison 3, deux en saison 1. Récif n'a joué que la saison 1, Vigie est archivée. */
const page = (overrides: Partial<PlayerPageDraft> = {}): PlayerPageDraft => ({
  profile: aProfile(),
  matches: ['m-1', 'm-2', 'm-3', 'm-4', 'm-5'].map((matchId, i) =>
    aMatch({ matchId, seasonId: i < 3 ? 's-3' : 's-1', editionId: i < 3 ? 'e-3' : 'e-1' }),
  ),
  seasons: [
    {
      seasonId: 's-3',
      name: 'Saison 3',
      rating,
      ranking: ranking(['Hauban', 'gold'], ['Vigie', 'silver']),
    },
    {
      seasonId: 's-1',
      name: 'Saison 1',
      rating,
      ranking: ranking(['Hauban', 'bronze'], ['Récif', 'elite']),
    },
  ],
  story: {
    titles: [],
    lineups: [
      ...lineup('m-1', ['Hauban', 'Vigie', 'Noroît'], 'Cabestan'),
      ...lineup('m-2', ['Hauban', 'Vigie'], 'Cabestan', false),
      ...lineup('m-3', ['Hauban', 'Vigie'], 'Sextant'),
      ...lineup('m-4', ['Hauban', 'Récif'], 'Cabestan'),
      ...lineup('m-5', ['Hauban', 'Récif'], 'Cabestan', false),
    ],
  },
  hiddenPlayerIds: new Set(['Vigie']),
  ...overrides,
});
const open = async (query = '', data = page()) => {
  openSite(`/player/p-lanterne${query}`, { players: { 'p-lanterne': data } });
  await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
};
const block = (name: string) => within(screen.getByRole('region', { name }));
/** Chaque ligne : le pseudo, les parties, puis le bilan. */
const rows = (name: string) =>
  block(name)
    .getAllByRole('listitem')
    .map((row) =>
      [...row.querySelectorAll('b, div > span, strong')].map((part) =>
        part.textContent.replace(/\s/g, ' '),
      ),
    );
const row = (nickname: string) => {
  const found = block('À ses côtés').getByText(nickname).closest('li');
  if (found === null) throw new Error(`${nickname} n’est pas dans une liste.`);
  return found;
};
const tierOf = (nickname: string) =>
  /ak-avatar--(\w+)/.exec(row(nickname).querySelector('.ak-avatar')?.className ?? '')?.[1];
const linkOf = (nickname: string) => row(nickname).querySelector('a')?.getAttribute('href');

describe('les rencontres d’un joueur', () => {
  it('montrent les trois coéquipiers de sa carrière qu’il a le plus eus, avec son bilan', async () => {
    await open();

    expect(rows('À ses côtés')).toEqual([
      ['Hauban', '5 parties', '3 V – 2 D'],
      ['Vigie', '3 parties', '2 V – 1 D'],
      ['Récif', '2 parties', '1 V – 1 D'],
    ]);
  });

  it('n’ont en face que l’adversaire de son rôle, dont l’icône est nommée', async () => {
    await open();

    expect(rows('En face')).toEqual([
      ['Cabestan', '4 parties', '2 V – 2 D'],
      ['Sextant', '1 partie', '1 V – 0 D'],
    ]);
    expect(block('En face').getAllByRole('img', { name: 'Jungle' })).toHaveLength(2);
  });

  it('sont celles de la saison choisie, et leurs liens y restent', async () => {
    await open('?season=s-1');

    expect(rows('À ses côtés')).toEqual([
      ['Hauban', '2 parties', '1 V – 1 D'],
      ['Récif', '2 parties', '1 V – 1 D'],
    ]);
    expect(linkOf('Récif')).toBe('/player/Récif?season=s-1');
    expect([tierOf('Hauban'), tierOf('Récif')]).toEqual(['bronze', 'elite']);
  });

  it('mènent à qui a joué une ancienne saison, sans lui donner son palier d’alors', async () => {
    await open();

    expect(linkOf('Récif')).toBe('/player/Récif');
    expect(tierOf('Récif')).toBe('unrated');
    expect(tierOf('Hauban')).toBe('gold');
  });

  it('nomment sans lien un joueur archivé', async () => {
    await open();

    expect(linkOf('Vigie')).toBeUndefined();
  });

  it('mènent à qui n’a jamais eu de note', async () => {
    await open();

    const link = block('En face').getByRole('link', { name: 'Cabestan' });
    expect(link.getAttribute('href')).toBe('/player/Cabestan');
  });

  it('ont leur lien quand il n’a joué que hors saison', async () => {
    const matches = page().matches.map((match) => ({ ...match, seasonId: null }));
    await open('', page({ profile: aProfile({ season: null }), matches, seasons: [] }));

    expect([linkOf('Hauban'), linkOf('Vigie')]).toEqual(['/player/Hauban', undefined]);
    expect(tierOf('Hauban')).toBe('unrated');
  });

  it('n’ont pas de palier quand le classement ne se lit pas', async () => {
    await open('', page({ seasons: [{ seasonId: 's-3', name: 'Saison 3', rating }] }));

    expect(tierOf('Hauban')).toBe('unrated');
  });

  it('n’ont pas de lien quand on ne sait pas qui est archivé', async () => {
    await open('', page({ hiddenPlayerIds: null }));

    expect(block('À ses côtés').queryByRole('link')).toBeNull();
    expect(rows('À ses côtés')).toHaveLength(3);
  });

  it('sous cinq parties en tout, ne donnent pas de bilan', async () => {
    const [season] = page().seasons ?? [];
    if (season === undefined) throw new Error('La fiche de test a une saison.');
    await open('', page({ matches: page().matches.slice(0, 3), seasons: [season] }));

    expect(rows('À ses côtés')[0]).toEqual(['Hauban', '3 parties']);
  });

  it('se lisent aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    await open();

    expect(rows('Played alongside')[0]).toEqual(['Hauban', '5 games', '3 W – 2 L']);
    expect(rows('Played against')).toHaveLength(2);
  });
});
