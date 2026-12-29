import type { SeriesFact } from '@arrakis/backend/domain';
import { describe, expect, it } from 'vitest';
import type { ListedMatch } from '#src/shared/matchup/rows.ts';
import { seriesRows } from '#src/shared/matchup/series-rows.ts';
import { aPermanentTeam } from '#support/site-data.ts';

const aGame = (matchNumber: number, overrides: Partial<ListedMatch> = {}): ListedMatch => ({
  matchNumber,
  matchday: null,
  isFinal: false,
  winnerTeam: 'PHA',
  teamA: 'PHA',
  teamB: 'MAR',
  ...overrides,
});
const aSeries = (overrides: Partial<SeriesFact> = {}): SeriesFact => ({
  id: 's-1',
  round: null,
  matchday: 2,
  bestOf: 3,
  ...overrides,
});

describe('les lignes d’une édition, une par série', () => {
  it('une série saisie donne son score, son vainqueur, sa journée et son format', () => {
    const series = aSeries();
    const games = [
      aGame(1, { series }),
      aGame(2, { series, winnerTeam: 'MAR' }),
      aGame(3, { series }),
    ];

    expect(seriesRows('league_div1', games, [])).toEqual([
      {
        score: { teams: ['PHA', 'MAR'], wins: [2, 1], winner: 0 },
        round: null,
        matchday: 2,
        bestOf: 3,
        games,
      },
    ]);
  });

  it('une série saisie pas encore gagnée n’a pas de vainqueur', () => {
    const [row] = seriesRows('tournament', [aGame(1, { series: aSeries() })], []);

    expect(row?.score).toEqual({ teams: ['PHA', 'MAR'], wins: [1, 0], winner: null });
    expect(row?.bestOf).toBe(3);
  });

  it('un ancien groupe incomplet ne dit pas de format : personne ne l’a jamais donné', () => {
    const [row] = seriesRows('league_div1', [aGame(1, { matchday: 1 })], []);

    expect(row).toMatchObject({ bestOf: null, score: { winner: 0 } });
  });

  it('réunit une équipe permanente écrite par son tag puis par son nom', () => {
    const teams = [aPermanentTeam({ tag: 'PHA', name: 'Les Phares' })];
    const games = [aGame(1), aGame(2, { teamA: 'Les Phares', winnerTeam: 'Les Phares' })];

    const rows = seriesRows('league_div1', games, teams);

    expect(rows.map(({ score }) => score)).toEqual([
      { teams: ['PHA', 'MAR'], wins: [2, 0], winner: 0 },
    ]);
  });
});
