import { describe, expect, it } from 'vitest';
import { currentTeamText, teamSeries, type TeamGame } from '#domain/index.ts';
import { aSeries, games, PHA, TEAMS } from '#support/domain/team-series.ts';

/** « 2-1 MAR gagnée (1,2,3) » : le score vu par les Phares, l'adversaire, l'issue, les manches. */
const lines = (...played: readonly TeamGame[]) =>
  teamSeries(PHA, played, TEAMS).map(({ teams, wins, winner, games: own }) =>
    [
      wins.join('-'),
      teams[1],
      winner === null ? 'inachevée' : winner === 0 ? 'gagnée' : 'perdue',
      `(${own.map((game) => game.matchNumber).join(',')})`,
    ].join(' '),
  );

describe('les séries d’une équipe', () => {
  it('manquent tant qu’elle n’a pas joué', () => {
    expect(lines()).toEqual([]);
  });

  it('réunissent les manches entre les mêmes équipes, le score de l’équipe d’abord', () => {
    const [first, second, third] = games('VDV', { series: aSeries() }) as [
      TeamGame,
      TeamGame,
      TeamGame,
    ];
    const swapped = { ...first, teams: ['MAR', 'PHA'] as const };

    expect(lines(swapped, second, third)).toEqual(['2-1 MAR gagnée (1,2,3)']);
  });

  it('reconnaissent chaque équipe à son tag ou à son nom', () => {
    const [first, second] = games('VV', { series: aSeries() }) as [TeamGame, TeamGame];
    const byName = {
      ...second,
      teams: ['marées ', 'Les Phares'] as const,
      winnerTeam: 'Les Phares',
    };

    expect(lines(first, byName)).toEqual(['2-0 MAR gagnée (1,2)']);
  });

  it('laissent de côté les matchs des autres équipes', () => {
    const others = games('VV', { teams: ['VDS', 'MAR'], matchNumber: 3 });

    expect(lines(...games('VV'), ...others)).toEqual(['2-0 MAR gagnée (1,2)']);
  });

  it('vont de la plus récente à la première, d’une édition à l’autre et dans une édition', () => {
    const old = games('VV', { editionId: 'z-avant', editionDate: '2025-12-01' });
    const recent = [...games('DD', { teams: ['PHA', 'VDS'] }), ...games('VV', { matchNumber: 3 })];

    expect(lines(...old, ...recent)).toEqual([
      '2-0 MAR gagnée (3,4)',
      '0-2 VDS perdue (1,2)',
      '2-0 MAR gagnée (1,2)',
    ]);
  });

  it('séparent deux séries du même jour contre la même équipe', () => {
    const first = games('VV', { series: aSeries({ id: 'aller' }) });
    const second = games('DD', { series: aSeries({ id: 'retour' }), matchNumber: 3 });

    expect(lines(...first, ...second)).toEqual(['0-2 MAR perdue (3,4)', '2-0 MAR gagnée (1,2)']);
  });

  it('comptent un match simple en BO1 comme une série', () => {
    expect(lines(...games('V', { series: aSeries({ bestOf: 1 }) }))).toEqual([
      '1-0 MAR gagnée (1)',
    ]);
  });

  it('donnent à l’équipe qui mène un ancien match sans format', () => {
    expect(lines(...games('D'))).toEqual(['0-1 MAR perdue (1)']);
  });

  it('réunissent les manches d’avant et d’après un renommage', () => {
    const renamed = { ...PHA, id: 'pha', formerTags: ['FAR'], formerNames: [] };
    const [first, second] = games('VV', { series: aSeries() }) as [TeamGame, TeamGame];
    const old = currentTeamText([renamed], 'league_div1', 'FAR');

    expect(lines({ ...first, teams: [old, 'MAR'], winnerTeam: old }, second)).toEqual([
      '2-0 MAR gagnée (1,2)',
    ]);
  });

  it('rangent deux éditions du même jour par identifiant, le plus grand d’abord', () => {
    const played = [...games('VV', { editionId: 'e1' }), ...games('DD', { editionId: 'e2' })];

    expect(lines(...played)).toEqual(['0-2 MAR perdue (1,2)', '2-0 MAR gagnée (1,2)']);
  });
});
