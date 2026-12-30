import { describe, expect, it } from 'vitest';
import {
  leagueRecords,
  leagueStandings,
  opponentRecords,
  teamSeries,
  teamSeriesRecord,
  teamTitles,
  type Matchup,
  type RankedLeague,
  type TeamGame,
} from '#domain/index.ts';
import { aSeries, games, PHA, TEAMS } from '#support/domain/team-series.ts';

describe('les titres d’une équipe', () => {
  const titlesOf = (...played: readonly TeamGame[]) => teamTitles(teamSeries(PHA, played, TEAMS));
  const aFinal = (results: string, editionId: string, editionDate: string) =>
    games(results, { isFinal: true, editionId, editionDate });

  it('nomme les éditions gagnées, de la plus récente à la première', () => {
    const old = aFinal('VV', 'ancienne', '2025-05-01');
    const recent = aFinal('VDV', 'récente', '2026-05-01');

    expect(titlesOf(...old, ...recent)).toEqual(['récente', 'ancienne']);
  });

  it('n’en donne pas pour une finale perdue, ni pour une édition sans finale', () => {
    const lost = aFinal('DD', 'perdue', '2026-05-01');

    expect(titlesOf(...lost, ...games('VV'))).toEqual([]);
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

  it('compte un titre par finale gagnée', () => {
    const final = { isFinal: true, matchNumber: 5 };
    const won = games('DVVV', { ...final, editionId: 'gagnée' });
    const lost = games('VDDD', { ...final, editionId: 'perdue' });

    expect(recordOf(...won, ...lost)).toEqual({ wins: 1, losses: 1, titles: 1 });
  });

  it('compte le titre d’une finale publiée à 1–0, comme le vainqueur de l’édition (ADR 0074)', () => {
    const series = aSeries({ round: 'grandFinal', bestOf: 5 });

    expect(recordOf(...games('V', { isFinal: true, series }))).toEqual({
      wins: 0,
      losses: 0,
      titles: 1,
    });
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

describe('les bilans de ligue d’une équipe', () => {
  const won = (winner: string, loser: string) => ({
    teams: [winner, loser] as const,
    winner: 0 as const,
    round: null,
  });
  const aLeague = (overrides: Partial<RankedLeague> = {}): RankedLeague => ({
    editionId: 'ligue',
    editionDate: '2026-12-01',
    standings: leagueStandings([], [won('VDS', 'PHA'), won('PHA', 'MAR'), won('VDS', 'MAR')]),
    games: [],
    ...overrides,
  });
  const leagues = (...played: readonly RankedLeague[]) => leagueRecords(PHA, played, TEAMS);

  it('donnent son rang et son bilan dans la phase de ligue', () => {
    expect(leagues(aLeague())).toEqual([
      { editionId: 'ligue', rank: 2, wins: 1, losses: 1, isWon: false },
    ]);
  });

  it('disent celles qu’elle a gagnées, écrite par son tag ou par son nom', () => {
    const isWon = (teams: Matchup) =>
      leagues(aLeague({ games: games('VVV', { teams, isFinal: true }) })).map((l) => l.isWon);

    expect([isWon(['PHA', 'VDS']), isWon(['Les Phares', 'VDS']), isWon(['VDS', 'PHA'])]).toEqual([
      [true],
      [true],
      [false],
    ]);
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

  it('la reconnaissent dans un classement qui l’écrit par son nom', () => {
    const standings = leagueStandings([], [won('Les Phares', 'MAR')]);

    expect(leagues(aLeague({ standings }))).toMatchObject([{ rank: 1, wins: 1, losses: 0 }]);
  });

  it.each([
    ['gagnée', 'VVV', true],
    ['perdue', 'DDD', false],
  ])('gardent celle dont elle n’a joué que la finale, %s', (_case, results, isWon) => {
    const final = games(results, { teams: ['Les Phares', 'VDS'], isFinal: true });
    const standings = leagueStandings([], [won('VDS', 'MAR')]);

    expect(leagues(aLeague({ standings, games: final }))).toEqual([
      { editionId: 'ligue', rank: null, wins: 0, losses: 0, isWon },
    ]);
  });

  it('rangent deux ligues du même jour par identifiant, le plus grand d’abord', () => {
    const [first, second] = [aLeague({ editionId: 'e1' }), aLeague({ editionId: 'e2' })];

    expect(leagues(first, second).map((l) => l.editionId)).toEqual(['e2', 'e1']);
  });
});
