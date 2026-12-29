import { describe, expect, it } from 'vitest';
import {
  attendance,
  byMatchday,
  finalOf,
  toMatches,
  type MatchPlayerRow,
} from '#src/features/edition/edition.ts';
import { seriesRows } from '#src/shared/matchup/series-rows.ts';

function aRow(overrides: Partial<MatchPlayerRow> = {}): MatchPlayerRow {
  return {
    matchId: 'm1',
    matchNumber: 1,
    matchday: null,
    isFinal: false,
    durationSeconds: 1865,
    winnerTeam: 'PHA',
    mvp: null,
    line: 0,
    side: 'A',
    playerId: 'p1',
    nickname: 'Lanterne',
    team: 'PHA',
    role: 'TOP',
    champion: 'Ornn',
    result: 'win',
    kills: 2,
    deaths: 1,
    assists: 8,
    ...overrides,
  };
}

describe('toMatches', () => {
  it('rassemble les joueurs d’un match face à face, ligne de rôle par ligne de rôle', () => {
    const rows = [
      aRow({ line: 1, side: 'B', role: 'JGL', nickname: 'Corvus', team: 'MAR', playerId: 'p4' }),
      aRow({
        line: 0,
        side: 'B',
        role: 'TOP',
        nickname: 'Gouvernail',
        team: 'MAR',
        playerId: 'p3',
      }),
      aRow({ line: 1, side: 'A', role: 'JGL', nickname: 'Boussole', playerId: 'p2' }),
      aRow({ line: 0, side: 'A', role: 'TOP', nickname: 'Lanterne', playerId: 'p1' }),
    ];

    const [match] = toMatches(rows);

    expect(match).toMatchObject({ teamA: 'PHA', teamB: 'MAR', winnerTeam: 'PHA' });
    expect(match?.lines.map((l) => [l.role, l.a?.nickname, l.b?.nickname])).toEqual([
      ['TOP', 'Lanterne', 'Gouvernail'],
      ['JGL', 'Boussole', 'Corvus'],
    ]);
  });

  it('laisse vide le côté d’une ligne de rôle où personne n’a été saisi', () => {
    const rows = [aRow({ line: 0, side: 'A', role: 'TOP', nickname: 'Lanterne' })];

    const [match] = toMatches(rows);

    expect(match?.lines.map((l) => [l.role, l.a?.nickname, l.b])).toEqual([
      ['TOP', 'Lanterne', null],
    ]);
  });

  it('range les matchs par numéro', () => {
    const rows = [
      aRow({ matchId: 'm3', matchNumber: 3 }),
      aRow({ matchId: 'm1', matchNumber: 1 }),
      aRow({ matchId: 'm2', matchNumber: 2 }),
    ];

    expect(toMatches(rows).map((m) => m.matchNumber)).toEqual([1, 2, 3]);
  });
});

describe('byMatchday', () => {
  /** Une manche de PHA contre MAR, réduite à un joueur par côté. */
  const aGame = (matchNumber: number, overrides: Partial<MatchPlayerRow> = {}) =>
    (['A', 'B'] as const).map((side) =>
      aRow({
        matchId: `m${String(matchNumber)}`,
        matchNumber,
        side,
        team: side === 'A' ? 'PHA' : 'MAR',
        ...overrides,
      }),
    );

  it('range les lignes d’une ligue par journée, et la phase finale à part, à la fin', () => {
    const matches = toMatches([
      ...aGame(1, { matchday: 2 }),
      ...aGame(2, { matchday: 1 }),
      ...aGame(3, { matchday: 2, isFinal: true }),
      ...aGame(4, { matchday: 3, isFinal: true }),
      ...aGame(5),
    ]);

    const days = byMatchday(seriesRows('league_div1', matches, []));

    expect(
      days.map((day) => [day.matchday, day.rows.map((r) => r.games.map((g) => g.matchNumber))]),
    ).toEqual([
      [1, [[2]]],
      [2, [[1]]],
      [null, [[5]]],
      ['finals', [[3, 4]]],
    ]);
  });
});

describe('finalOf', () => {
  it('écrit le vainqueur d’abord, quel que soit son côté', () => {
    expect(
      finalOf([
        { matchNumber: 1, isFinal: false, winnerTeam: 'ZAU', teamA: 'ZAU', teamB: 'MAR' },
        { matchNumber: 2, isFinal: true, winnerTeam: 'PHA', teamA: 'PHA', teamB: 'MAR' },
        { matchNumber: 3, isFinal: true, winnerTeam: 'MAR', teamA: 'PHA', teamB: 'MAR' },
        { matchNumber: 4, isFinal: true, winnerTeam: 'MAR', teamA: 'MAR', teamB: 'PHA' },
      ]),
    ).toBe('MAR 2–1 PHA');
  });

  it('manque sans finale', () => {
    expect(finalOf([])).toBeNull();
  });

  it('manque quand les manches connues font égalité, comme sur l’accueil', () => {
    expect(
      finalOf([
        { matchNumber: 1, isFinal: true, winnerTeam: 'PHA', teamA: 'PHA', teamB: 'MAR' },
        { matchNumber: 2, isFinal: true, winnerTeam: 'MAR', teamA: 'PHA', teamB: 'MAR' },
      ]),
    ).toBeNull();
  });
});

describe('attendance', () => {
  it('compte les équipes et les joueurs des matchs, chacun une fois', () => {
    const matches = toMatches([
      aRow({ matchId: 'm1', side: 'A', team: 'PHA', playerId: 'p1' }),
      aRow({ matchId: 'm1', side: 'B', team: 'MAR', playerId: 'p2' }),
      aRow({ matchId: 'm2', side: 'A', team: 'pha ', playerId: 'p1' }),
      aRow({ matchId: 'm2', side: 'B', team: 'VAG', playerId: 'p3' }),
    ]);

    expect(attendance(matches)).toEqual({ teams: 3, players: 3 });
  });
});
