import { describe, expect, it } from 'vitest';
import type { MatchResult } from '#domain/performance.ts';
import {
  longestWinStreak,
  playerRecords,
  type RecordSeason,
} from '#domain/player-story/records.ts';
import { aGame } from '#support/domain/player-story.ts';

describe('les victoires de suite', () => {
  const winter = (matchNumber: number, result: MatchResult) =>
    aGame({ editionId: 'hiver', editionDate: '2026-01-10', matchNumber, result });
  const spring = (matchNumber: number, result: MatchResult) =>
    aGame({ editionId: 'printemps', editionDate: '2026-04-01', matchNumber, result });

  it('s’arrêtent à la première défaite : la plus longue suite compte', () => {
    const played = [winter(1, 'win'), winter(2, 'win'), winter(3, 'loss'), winter(4, 'win')];

    expect(longestWinStreak(played)).toBe(2);
  });

  it('se comptent dans l’ordre où les matchs ont été joués, pas dans celui où ils arrivent', () => {
    const played = [winter(1, 'win'), winter(3, 'win'), winter(4, 'win'), winter(2, 'loss')];

    expect(longestWinStreak(played)).toBe(2);
  });

  it('continuent d’une édition à la suivante', () => {
    const played = [spring(1, 'win'), spring(2, 'loss'), winter(1, 'loss'), winter(2, 'win')];

    expect(longestWinStreak(played)).toBe(2);
  });
});

const aSeason = (seasonId: string, overrides: Partial<RecordSeason> = {}): RecordSeason => ({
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
