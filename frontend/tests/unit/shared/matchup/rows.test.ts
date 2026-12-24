import { describe, expect, it } from 'vitest';
import { toRows, type ListedMatch, type MatchupRow } from '#src/shared/matchup/rows.ts';

const aGame = (matchNumber: number, overrides: Partial<ListedMatch> = {}): ListedMatch => ({
  matchNumber,
  matchday: null,
  isFinal: false,
  winnerTeam: 'PHA',
  teamA: 'PHA',
  teamB: 'MAR',
  ...overrides,
});

const shown = (rows: readonly MatchupRow<ListedMatch>[]) =>
  rows.map(({ score, games }) => [
    ...score.teams,
    score.wins.join('–'),
    games.map((game) => game.matchNumber),
  ]);

describe('toRows', () => {
  it('donne une ligne à chaque match, qui vaut 1–0', () => {
    expect(shown(toRows([aGame(1), aGame(2, { winnerTeam: 'MAR' })]))).toEqual([
      ['PHA', 'MAR', '1–0', [1]],
      ['PHA', 'MAR', '0–1', [2]],
    ]);
  });

  it('regroupe les manches de la finale, à la place de la dernière', () => {
    const rows = toRows([
      aGame(1),
      aGame(2, { isFinal: true }),
      aGame(3, { isFinal: true, teamA: 'MAR', teamB: 'PHA', winnerTeam: 'MAR' }),
      aGame(4),
      aGame(5, { isFinal: true }),
    ]);

    expect(shown(rows)).toEqual([
      ['PHA', 'MAR', '1–0', [1]],
      ['PHA', 'MAR', '1–0', [4]],
      ['PHA', 'MAR', '2–1', [2, 3, 5]],
    ]);
    expect(rows.map((row) => row.isFinal)).toEqual([false, false, true]);
  });

  it('laisse séparées des manches de finale qui n’opposent pas les mêmes équipes', () => {
    const rows = toRows([aGame(1, { isFinal: true }), aGame(2, { isFinal: true, teamB: 'VAG' })]);

    expect(shown(rows)).toEqual([
      ['PHA', 'MAR', '1–0', [1]],
      ['PHA', 'VAG', '1–0', [2]],
    ]);
  });
});
