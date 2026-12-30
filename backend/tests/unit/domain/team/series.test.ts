import { describe, expect, it } from 'vitest';
import {
  currentTeamText,
  teamSeries,
  leagueRecords,
  leagueStandings,
  opponentRecords,
  teamSeriesRecord,
  type RankedLeague,
  type SeriesFact,
  type TeamGame,
} from '#domain/index.ts';

const aTeam = (tag: string, name: string) => ({ tag, name, archived: false });
const PHA = aTeam('PHA', 'Les Phares');
const TEAMS = [PHA, aTeam('MAR', 'Marées'), aTeam('VDS', 'Vent du Sud')];

/** Les manches des Phares contre une équipe : « VDV », deux gagnées et une perdue. */
const games = (results: string, overrides: Partial<TeamGame> = {}): TeamGame[] => {
  const { teams = ['PHA', 'MAR'], matchNumber = 1 } = overrides;
  return Array.from(results, (result, i) => ({
    editionId: 'ligue',
    editionType: 'league_div1',
    editionDate: '2026-12-01',
    isFinal: false,
    ...overrides,
    matchNumber: matchNumber + i,
    teams,
    winnerTeam: result === 'V' ? teams[0] : teams[1],
  }));
};

const aSeries = (overrides: Partial<SeriesFact> = {}): SeriesFact => ({
  id: 'serie',
  round: null,
  matchday: null,
  bestOf: 3,
  ...overrides,
});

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
});

describe('le bilan d’une équipe en séries', () => {
  const recordOf = (...played: readonly TeamGame[]) =>
    teamSeriesRecord(teamSeries(PHA, played, TEAMS));

  it('est vide sans série', () => {
    expect(recordOf()).toEqual({ wins: 0, losses: 0, titles: 0 });
  });

  it('compte une victoire ou une défaite par série, toutes saisons confondues', () => {
    const past = games('VDV', { editionId: 'avant', editionDate: '2025-12-01' });
    const recent = [...games('VV'), ...games('DD', { teams: ['PHA', 'VDS'], matchNumber: 3 })];

    expect(recordOf(...past, ...recent)).toMatchObject({ wins: 2, losses: 1 });
  });

  it('ne donne une série inachevée à personne', () => {
    expect(recordOf(...games('D', { series: aSeries() }))).toMatchObject({ wins: 0, losses: 0 });
  });

  it('compte un titre par finale gagnée, comme le vainqueur de l’édition', () => {
    const final = { isFinal: true, matchNumber: 5 };
    const won = games('DVVV', { ...final, editionId: 'gagnée' });
    const lost = games('VDDD', { ...final, editionId: 'perdue' });
    // Une finale publiée à 1–0 a déjà un vainqueur, même en BO5 (ADR 0074).
    const begun = games('V', {
      ...final,
      editionId: 'commencée',
      series: aSeries({ round: 'grandFinal', bestOf: 5 }),
    });

    expect(recordOf(...won, ...lost, ...begun)).toEqual({ wins: 1, losses: 1, titles: 2 });
  });
});

describe('le bilan d’une équipe contre chacune des autres', () => {
  const against = (...played: readonly TeamGame[]) =>
    opponentRecords(teamSeries(PHA, played, TEAMS));

  it('compte les séries gagnées et perdues contre chacune, la plus affrontée d’abord', () => {
    const played = [
      ...games('VV', { teams: ['PHA', 'GDL'] }),
      ...games('VV', { matchNumber: 3 }),
      ...games('DD', { matchNumber: 5, editionId: 'avant' }),
    ];

    expect(against(...played)).toEqual([
      { opponent: 'MAR', wins: 1, losses: 1 },
      { opponent: 'GDL', wins: 1, losses: 0 },
    ]);
  });

  it('range par nom celles qu’elle a autant affrontées', () => {
    const played = [
      ...games('VV', { teams: ['PHA', 'GDL'] }),
      ...games('VV', { teams: ['PHA', 'VDS'], matchNumber: 3 }),
    ];

    expect(against(...played).map(({ opponent }) => opponent)).toEqual(['GDL', 'VDS']);
  });

  it('reconnaît une équipe non permanente, écrite avec une autre casse', () => {
    const played = [
      ...games('VV', { teams: ['PHA', 'Invités'] }),
      ...games('DD', { teams: ['PHA', 'invités '], editionId: 'avant' }),
    ];

    expect(against(...played)).toMatchObject([{ wins: 1, losses: 1 }]);
  });

  it('attend la fin d’une première série pour montrer un adversaire', () => {
    expect(against(...games('V', { series: aSeries() }))).toEqual([]);
  });
});

describe('les ligues d’une équipe, saison après saison', () => {
  const won = (winner: string, loser: string) => ({
    teams: [winner, loser] as const,
    winner: 0 as const,
    round: null,
  });
  const aLeague = (overrides: Partial<RankedLeague> = {}): RankedLeague => ({
    editionId: 'ligue',
    editionDate: '2026-12-01',
    standings: leagueStandings([], [won('VDS', 'PHA'), won('PHA', 'MAR'), won('VDS', 'MAR')]),
    winner: null,
    ...overrides,
  });
  const leagues = (...played: readonly RankedLeague[]) => leagueRecords(PHA, played, TEAMS);

  it('donnent son rang et son bilan dans la phase de ligue', () => {
    expect(leagues(aLeague())).toEqual([
      { editionId: 'ligue', rank: 2, wins: 1, losses: 1, isWon: false },
    ]);
  });

  it('disent celles qu’elle a gagnées, écrite par son tag ou par son nom', () => {
    const isWon = (winner: string | null) => leagues(aLeague({ winner })).map((l) => l.isWon);

    expect([isWon('PHA'), isWon('Les Phares'), isWon('VDS')]).toEqual([[true], [true], [false]]);
  });

  it('vont de la plus récente à la première, sans celles où elle n’était pas', () => {
    const before = aLeague({ editionId: 'z-avant', editionDate: '2025-12-01' });
    const other = aLeague({ editionId: 'autre', standings: leagueStandings(['MAR'], []) });

    expect(leagues(before, other, aLeague()).map((l) => l.editionId)).toEqual(['ligue', 'z-avant']);
  });

  it('n’ont pas de rang tant qu’aucune de ses séries n’est finie', () => {
    const standings = leagueStandings(['PHA', 'MAR'], []);

    expect(leagues(aLeague({ standings }))).toMatchObject([{ rank: null, wins: 0, losses: 0 }]);
  });
});
