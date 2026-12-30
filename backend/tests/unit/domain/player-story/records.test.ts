import { describe, expect, it } from 'vitest';
import {
  longestWinStreak,
  playerRecords,
  type SeasonFigures,
} from '#domain/player-story/records.ts';
import { aGame, games } from '#support/domain/player-story.ts';

describe('les victoires de suite', () => {
  it('se comptent d’une édition à la suivante, dans l’ordre où elles ont été jouées', () => {
    const played = [
      aGame({ matchNumber: 1, result: 'loss' }),
      aGame({ matchNumber: 2 }),
      ...games(2, { editionId: 'coupe', editionDate: '2026-02-01' }),
      aGame({ editionId: 'fin', editionDate: '2026-03-01', result: 'loss' }),
    ];

    expect(longestWinStreak(played.toReversed())).toBe(3);
  });
});

const aSeason = (seasonId: string, overrides: Partial<SeasonFigures> = {}): SeasonFigures => ({
  seasonId,
  games: 10,
  winrate: 50,
  kda: 3,
  bestRating: 75,
  rank: 8,
  ...overrides,
});

describe('les records d’un joueur', () => {
  it('gardent la meilleure valeur de chaque chiffre, avec sa saison', () => {
    const seasons = [
      aSeason('s1', { bestRating: 94, rank: 1 }),
      aSeason('s2', { winrate: 61 }),
      aSeason('s3', { kda: 5 }),
    ];

    expect(playerRecords(seasons)).toEqual({
      bestRating: { seasonId: 's1', value: 94 },
      rank: { seasonId: 's1', value: 1 },
      winrate: { seasonId: 's2', value: 61 },
      kda: { seasonId: 's3', value: 5 },
    });
  });

  it('laissent de côté une saison de moins de cinq parties', () => {
    const seasons = [aSeason('s1', { games: 4, kda: 12, rank: null }), aSeason('s2', { games: 5 })];

    expect(playerRecords(seasons).kda).toEqual({ seasonId: 's2', value: 3 });
  });

  it('restent à la première saison à égalité', () => {
    expect(playerRecords([aSeason('s1'), aSeason('s2')]).rank).toEqual({
      seasonId: 's1',
      value: 8,
    });
  });

  it('manquent à qui n’a joué qu’une soirée', () => {
    expect(playerRecords([aSeason('s1', { games: 3 })])).toEqual({
      bestRating: null,
      rank: null,
      winrate: null,
      kda: null,
    });
  });
});
