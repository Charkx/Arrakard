import { describe, expect, it } from 'vitest';
import {
  attendance,
  byMatchday,
  finalOf,
  toMatches,
  type MatchPlayerRow,
  type MatchRow,
} from '#src/features/edition/edition.ts';
import { toRows } from '#src/shared/matchup/rows.ts';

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

describe('toRows', () => {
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
  /** La même affiche, côtés inversés. */
  const swapped = (rows: MatchPlayerRow[]) =>
    rows.map((row) => ({ ...row, team: row.team === 'PHA' ? 'MAR' : 'PHA' }));
  const shown = (rows: readonly MatchRow[]) =>
    rows.map(({ score, games }) => [
      ...score.teams,
      score.wins.join('–'),
      games.map((game) => game.matchNumber),
    ]);

  it('donne une ligne à chaque match, qui vaut 1–0', () => {
    const matches = toMatches([...aGame(1), ...aGame(2, { winnerTeam: 'MAR' })]);

    expect(shown(toRows(matches))).toEqual([
      ['PHA', 'MAR', '1–0', [1]],
      ['PHA', 'MAR', '0–1', [2]],
    ]);
  });

  it('regroupe les manches de la finale, à la place de la dernière', () => {
    const final = { isFinal: true };
    const matches = toMatches([
      ...aGame(1),
      ...aGame(2, final),
      ...swapped(aGame(3, { ...final, winnerTeam: 'MAR' })),
      ...aGame(4),
      ...aGame(5, final),
    ]);

    const rows = toRows(matches);

    expect(shown(rows)).toEqual([
      ['PHA', 'MAR', '1–0', [1]],
      ['PHA', 'MAR', '1–0', [4]],
      ['PHA', 'MAR', '2–1', [2, 3, 5]],
    ]);
    expect(rows.map((row) => row.isFinal)).toEqual([false, false, true]);
  });

  it('laisse séparées des manches de finale qui n’opposent pas les mêmes équipes', () => {
    const matches = toMatches([
      ...aGame(1, { isFinal: true }),
      ...aGame(2, { isFinal: true }).map((r) => (r.team === 'MAR' ? { ...r, team: 'VAG' } : r)),
    ]);

    expect(shown(toRows(matches))).toEqual([
      ['PHA', 'MAR', '1–0', [1]],
      ['PHA', 'VAG', '1–0', [2]],
    ]);
  });

  it('range les lignes d’une ligue par journée, une finale jouée sur deux journées comprise', () => {
    const matches = toMatches([
      ...aGame(1, { matchday: 2 }),
      ...aGame(2, { matchday: 1 }),
      ...aGame(3, { matchday: 2, isFinal: true }),
      ...aGame(4, { matchday: 3, isFinal: true }),
    ]);

    const days = byMatchday(toRows(matches));

    expect(
      days.map((day) => [day.matchday, day.rows.map((r) => r.games.map((g) => g.matchNumber))]),
    ).toEqual([
      [1, [[2]]],
      [2, [[1]]],
      [3, [[3, 4]]],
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
