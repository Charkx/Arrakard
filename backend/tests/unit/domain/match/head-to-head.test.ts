import { describe, expect, it } from 'vitest';
import { headToHead, type TeamMatchFact } from '#domain/index.ts';

const aMatch = (matchId: string, overrides: Partial<TeamMatchFact> = {}): TeamMatchFact => ({
  matchId,
  matchNumber: 1,
  matchday: null,
  isFinal: false,
  editionId: 'ligue',
  editionName: 'Ligue',
  editionDate: '2026-12-01',
  won: true,
  ...overrides,
});

/** Les mêmes matchs, vus par l'adversaire. */
const seenByOpponent = (matches: readonly TeamMatchFact[]): TeamMatchFact[] =>
  matches.map((match) => ({ ...match, won: !match.won }));

describe('les confrontations de deux équipes', () => {
  it('sont vides, et le disent, si elles ne se sont jamais affrontées', () => {
    const history = headToHead([aMatch('m1')], [aMatch('m2')]);

    expect(history).toEqual({ neverMet: true, wins: [0, 0], matchups: [] });
  });

  it('ne gardent que les matchs joués l’une contre l’autre', () => {
    const shared = aMatch('m1', { matchday: 3 });

    const history = headToHead(
      [shared, aMatch('m2', { matchNumber: 2 })],
      [...seenByOpponent([shared]), aMatch('m3', { matchNumber: 3 })],
    );

    expect(history).toEqual({
      neverMet: false,
      wins: [1, 0],
      matchups: [
        {
          editionId: 'ligue',
          editionName: 'Ligue',
          editionDate: '2026-12-01',
          matchday: 3,
          isFinal: false,
          wins: [1, 0],
          winner: 0,
        },
      ],
    });
  });

  it('comptent une finale en plusieurs manches une seule fois, avec son score', () => {
    const games = [
      aMatch('g3', { matchNumber: 7, isFinal: true, won: false }),
      aMatch('g1', { matchNumber: 5, isFinal: true, won: false }),
      aMatch('g2', { matchNumber: 6, isFinal: true }),
    ];

    const history = headToHead(games, seenByOpponent(games));

    expect(history.wins).toEqual([0, 1]);
    expect(history.matchups).toMatchObject([{ isFinal: true, wins: [1, 2], winner: 1 }]);
  });

  it('séparent les finales de deux éditions, et la finale des autres matchs', () => {
    const matches = [
      aMatch('m1'),
      aMatch('f1', { matchNumber: 2, isFinal: true }),
      aMatch('f2', { editionId: 'tournoi', isFinal: true, won: false }),
    ];

    const history = headToHead(matches, seenByOpponent(matches));

    expect(history.wins).toEqual([2, 1]);
  });

  it('vont de la plus récente à la plus ancienne', () => {
    const matches = [
      aMatch('m1', { matchday: 1, matchNumber: 1 }),
      aMatch('m2', { matchday: 2, matchNumber: 4 }),
      aMatch('m3', { matchday: 9, editionId: 'avant', editionDate: '2026-11-01' }),
      aMatch('m4', { matchday: 5, editionId: 'apres', editionDate: '2026-12-20' }),
    ];

    const history = headToHead(matches, seenByOpponent(matches));

    expect(history.matchups.map(({ matchday }) => matchday)).toEqual([5, 2, 1, 9]);
  });
});
