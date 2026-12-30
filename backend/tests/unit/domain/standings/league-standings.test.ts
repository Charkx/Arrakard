import { describe, expect, it } from 'vitest';
import { leagueStandings, type LeagueResult } from '#domain/standings/league-standings.ts';

/** Une série de la phase de ligue : le premier nommé l'emporte. */
const won = (
  winner: string,
  loser: string,
  overrides: Partial<LeagueResult> = {},
): LeagueResult => ({
  teams: [winner, loser],
  winner: 0,
  round: null,
  ...overrides,
});

const lines = (teams: readonly string[], matches: readonly LeagueResult[]) =>
  leagueStandings(teams, matches).map(
    ({ rank, team, wins, losses }) => `${String(rank)} ${team} ${String(wins)}-${String(losses)}`,
  );

describe('leagueStandings', () => {
  it('classe les équipes par victoires', () => {
    expect(lines([], [won('GIE', 'SAL'), won('GIE', 'ARK'), won('ARK', 'SAL')])).toEqual([
      '1 GIE 2-0',
      '2 ARK 1-1',
      '3 SAL 0-2',
    ]);
  });

  it('met à zéro une équipe engagée qui n’a pas joué', () => {
    expect(lines(['ARK', 'SAL', 'GIE'], [won('GIE', 'SAL')])).toEqual([
      '1 GIE 1-0',
      '2 ARK 0-0',
      '3 SAL 0-1',
    ]);
  });

  it('met toutes les équipes à zéro sans aucun match', () => {
    expect(lines(['SAL', 'ARK'], [])).toEqual(['1 ARK 0-0', '1 SAL 0-0']);
  });

  it('à victoires égales, place devant celle qui a le moins perdu', () => {
    expect(lines([], [won('ARK', 'CAL'), won('GIE', 'ARK'), won('SAL', 'CAL')])).toEqual([
      '1 GIE 1-0',
      '1 SAL 1-0',
      '3 ARK 1-1',
      '4 CAL 0-2',
    ]);
  });

  it('à bilan égal, départage par les matchs entre les équipes à égalité', () => {
    const matches = [won('SAL', 'ARK'), won('ARK', 'CAL'), won('GIE', 'SAL'), won('GIE', 'CAL')];

    expect(lines([], matches)).toEqual(['1 GIE 2-0', '2 SAL 1-1', '3 ARK 1-1', '4 CAL 0-2']);
  });

  it('compte toutes les rencontres entre deux équipes à égalité', () => {
    const matches = [
      won('SAL', 'ARK'),
      won('SAL', 'ARK'),
      won('ARK', 'SAL'),
      won('ARK', 'CAL'),
      won('CAL', 'SAL'),
    ];

    expect(lines([], matches)).toEqual(['1 SAL 2-2', '2 ARK 2-2', '3 CAL 1-1']);
  });

  it('reprend le départage dans un groupe plus petit encore à égalité', () => {
    // A, B, C et D sont à 2-2 : A et B ont deux victoires entre elles quatre, C et D une seule.
    const matches = [
      won('A', 'B'),
      won('A', 'C'),
      won('D', 'A'),
      won('B', 'C'),
      won('B', 'D'),
      won('C', 'D'),
      won('E', 'A'),
      won('E', 'B'),
      won('C', 'F'),
      won('D', 'F'),
    ];

    expect(lines([], matches)).toEqual([
      '1 E 2-0',
      '2 A 2-2',
      '3 B 2-2',
      '4 C 2-2',
      '5 D 2-2',
      '6 F 0-2',
    ]);
  });

  it('donne le même rang à trois équipes qui se sont battues en rond', () => {
    expect(lines([], [won('ARK', 'SAL'), won('SAL', 'GIE'), won('GIE', 'ARK')])).toEqual([
      '1 ARK 1-1',
      '1 GIE 1-1',
      '1 SAL 1-1',
    ]);
  });

  it.each(['loserRound', 'winnerFinal', 'loserFinal', 'grandFinal'] as const)(
    'laisse la phase finale de côté : %s ne compte pas',
    (round) => {
      const playoff = won('SAL', 'ARK', { round });

      expect(lines([], [won('ARK', 'SAL'), playoff])).toEqual(['1 ARK 1-0', '2 SAL 0-1']);
    },
  );

  it('montre les équipes d’une série sans vainqueur, sans victoire ni défaite', () => {
    expect(lines([], [won('ARK', 'SAL'), won('ARK', 'GIE', { winner: null })])).toEqual([
      '1 ARK 1-0',
      '2 GIE 0-0',
      '3 SAL 0-1',
    ]);
  });

  it('reconnaît une équipe malgré la casse et les espaces', () => {
    const typed = won('ark ', 'SAL');

    expect(lines(['ARK'], [typed])).toEqual(['1 ARK 1-0', '2 SAL 0-1']);
  });

  it('donne l’écart de manches des séries gagnées, sans qu’il départage', () => {
    const differences = leagueStandings(
      [],
      [
        won('GIE', 'SAL', { wins: [2, 0] }),
        won('ARK', 'CAL', { wins: [2, 1] }),
        // Pas encore gagnée, ou de la phase finale : elle ne compte pas.
        won('ARK', 'SAL', { winner: null, wins: [1, 0] }),
        won('ARK', 'SAL', { round: 'grandFinal', wins: [3, 0] }),
        // Un forfait n'a pas de manche.
        won('ARK', 'GIE'),
      ],
    ).map(({ team, gameDifference }) => [team, gameDifference]);

    expect(differences).toEqual([
      ['ARK', 1],
      ['GIE', 2],
      ['CAL', -1],
      ['SAL', -2],
    ]);
  });
});
