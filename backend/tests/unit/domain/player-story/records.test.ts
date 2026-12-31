import { describe, expect, it } from 'vitest';
import type { MatchResult } from '#domain/performance.ts';
import {
  bestRating,
  longestWinStreak,
  playerRecords,
  recordSeason,
  type RecordSeason,
} from '#domain/player-story/records.ts';
import { aGame, games } from '#support/domain/player-story.ts';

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

  it.each([
    ['la frise', { bestRating: undefined }, 'bestRating'],
    ['le classement', { rank: undefined }, 'rank'],
  ] as const)(
    'se taisent si %s d’une saison ne se lit pas : le vrai record y est peut-être',
    (_case, unread, kind) => {
      const records = playerRecords([aSeason('s1', unread), aSeason('s2')]);

      expect(records[kind]).toBeNull();
      expect(records.winrate).toEqual({ seasonId: 's1', value: 50 });
    },
  );

  it('se lisent même si la saison illisible ne compte pas', () => {
    const seasons = [aSeason('s1', { games: 2, rank: undefined }), aSeason('s2')];

    expect(playerRecords(seasons).rank).toEqual({ seasonId: 's2', value: 8 });
  });
});

describe('les chiffres d’une saison', () => {
  it('se comptent sur ses parties et sa frise', () => {
    const played = [
      ...games(2, { kills: 4, deaths: 2, assists: 6 }),
      aGame({ result: 'loss', kills: 1, deaths: 5, assists: 0 }),
    ];

    expect(recordSeason({ seasonId: 's1', games: played, ratings: [77, 94, 90], rank: 3 })).toEqual(
      {
        seasonId: 's1',
        games: 3,
        winrate: 67,
        // (4 + 6 + 4 + 6 + 1 + 0) / (2 + 2 + 5) = 2,33
        kda: 2.3,
        bestRating: 94,
        rank: 3,
      },
    );
  });

  it('arrondissent le KDA au dixième depuis sa valeur exacte (ADR 0085)', () => {
    // 17 / 11 = 1,545 : le centième, 1,55, donnerait 1,6.
    const played = [aGame({ kills: 10, deaths: 11, assists: 7 })];

    expect(recordSeason({ seasonId: 's1', games: played, ratings: [], rank: null }).kda).toBe(1.5);
  });

  it('n’ont pas de meilleure note sans frise', () => {
    expect(bestRating([])).toBeUndefined();
  });
});
