import { describe, expect, it } from 'vitest';
import { nightRecords, type NightGame } from '#domain/edition/night-records.ts';

/** Le premier nommé gagne, avec ces kills de chaque côté. */
const won = (winner: string, loser: string, kills: readonly [number, number]): NightGame => ({
  winnerTeam: winner,
  teams: [winner, loser],
  kills,
});

const lines = (games: readonly NightGame[]) =>
  nightRecords(games).map(
    ({ rank, team, wins, losses, killDifference }) =>
      `${String(rank)} ${team} ${String(wins)}-${String(losses)} ${String(killDifference)}`,
  );

describe('nightRecords', () => {
  it('ne rend rien sans match', () => {
    expect(nightRecords([])).toEqual([]);
  });

  it('range par victoires, puis par écart de kills', () => {
    const games = [
      won('Zaun', 'Ionia', [30, 10]),
      won('Noxus', 'Demacia', [20, 15]),
      won('Ionia', 'Demacia', [12, 10]),
    ];

    expect(lines(games)).toEqual([
      '1 Zaun 1-0 20',
      '2 Noxus 1-0 5',
      '3 Ionia 1-1 -18',
      '4 Demacia 0-2 -7',
    ]);
  });

  it('à victoires égales, met devant celle qui a perdu le moins, malgré ses kills', () => {
    const games = [won('Zaun', 'Ionia', [11, 10]), won('Noxus', 'Demacia', [40, 5])];

    expect(lines([...games, won('Ionia', 'Noxus', [12, 10])]).slice(0, 2)).toEqual([
      '1 Zaun 1-0 1',
      '2 Noxus 1-1 33',
    ]);
  });

  it('donne le même rang à deux équipes que rien ne sépare, par nom', () => {
    expect(lines([won('Zaun', 'Ionia', [10, 5]), won('Noxus', 'Demacia', [10, 5])])).toEqual([
      '1 Noxus 1-0 5',
      '1 Zaun 1-0 5',
      '3 Demacia 0-1 -5',
      '3 Ionia 0-1 -5',
    ]);
  });

  it('reconnaît une équipe malgré la casse et les espaces', () => {
    expect(lines([won('Zaun', 'Ionia', [10, 5]), won('zaun ', 'Ionia', [10, 5])])).toEqual([
      '1 Zaun 2-0 10',
      '2 Ionia 0-2 -10',
    ]);
  });
});
