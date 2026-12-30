import { describe, expect, it } from 'vitest';
import {
  filterHistory,
  nameSides,
  playerHistory,
  recordOf,
  type EditionGame,
  type HistoryPerformance,
} from '#src/features/player/history.ts';
import { aPermanentTeam } from '#support/site-data.ts';

/** Une partie du joueur : gagnée avec PHA dans une ligue, par défaut. */
const aPerformance = (overrides: Partial<HistoryPerformance> = {}): HistoryPerformance => ({
  matchId: 'm-1',
  editionId: 'e-1',
  editionName: 'Ligue des Marées',
  editionType: 'league_div1',
  editionDate: '2026-12-04',
  seasonId: 's-3',
  durationSeconds: 1800,
  team: 'PHA',
  champion: 'Vi',
  result: 'win',
  kills: 4,
  deaths: 2,
  assists: 6,
  ...overrides,
});

/** Le match correspondant : PHA bat MAR. */
const aGame = (overrides: Partial<EditionGame> = {}): EditionGame => ({
  matchId: 'm-1',
  editionId: 'e-1',
  matchNumber: 1,
  matchday: 1,
  isFinal: false,
  winnerTeam: 'PHA',
  teamA: 'PHA',
  teamB: 'MAR',
  ...overrides,
});

describe('l’historique d’un joueur', () => {
  it('est vide pour qui n’a pas joué', () => {
    expect(playerHistory([], [], [])).toEqual([]);
  });

  it('réunit les manches d’une série, vue par le joueur', () => {
    const history = playerHistory(
      [
        aPerformance(),
        aPerformance({ matchId: 'm-2', result: 'loss', champion: 'Ahri' }),
        aPerformance({ matchId: 'm-3' }),
      ],
      [
        aGame(),
        // Les côtés s'inversent d'une manche à l'autre.
        aGame({
          matchId: 'm-2',
          matchNumber: 2,
          teamA: 'MAR',
          teamB: 'PHA',
          winnerTeam: 'MAR',
        }),
        aGame({ matchId: 'm-3', matchNumber: 3 }),
      ],
      [],
    );

    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      result: 'win',
      score: [2, 1],
      team: 'PHA',
      opponent: 'MAR',
      bestOf: 3,
      matchday: 1,
      isSingle: false,
    });
    expect(history[0]?.games.map((g) => [g.number, g.matchId, g.champion])).toEqual([
      [1, 'm-1', 'Vi'],
      [2, 'm-2', 'Ahri'],
      [3, 'm-3', 'Vi'],
    ]);
  });

  it('donne le score et le résultat du côté du joueur, même côté B', () => {
    const [series] = playerHistory(
      [aPerformance({ team: 'MAR', result: 'loss' })],
      [aGame(), aGame({ matchId: 'm-2', matchNumber: 2 })],
      [],
    );

    expect(series).toMatchObject({
      result: 'loss',
      score: [0, 2],
      team: 'MAR',
      opponent: 'PHA',
    });
  });

  it('ne compte que les manches qu’il a jouées, sous leur vrai numéro', () => {
    const [series] = playerHistory(
      [aPerformance({ matchId: 'm-2' })],
      [aGame({ winnerTeam: 'MAR' }), aGame({ matchId: 'm-2', matchNumber: 2 })],
      [],
    );

    expect(series?.score).toEqual([1, 1]);
    expect(series?.games.map((g) => g.number)).toEqual([2]);
  });

  it('laisse de côté les séries de son édition qu’il n’a pas jouées', () => {
    const history = playerHistory(
      [aPerformance()],
      [aGame(), aGame({ matchId: 'm-9', matchNumber: 9, teamA: 'GGL', winnerTeam: 'GGL' })],
      [],
    );

    expect(history).toHaveLength(1);
  });

  it('ne donne pas de résultat à une série inachevée', () => {
    const series = { id: 's-1', round: null, matchday: 1, bestOf: 3 } as const;

    const [unfinished] = playerHistory([aPerformance()], [aGame({ series })], []);

    expect(unfinished).toMatchObject({ result: null, score: [1, 0] });
  });

  it('va de la plus récente à la première, toutes saisons confondues', () => {
    const inhouse = {
      editionId: 'e-2',
      editionType: 'inhouse',
      editionDate: '2026-12-10',
    } as const;
    const history = playerHistory(
      [
        aPerformance({ matchId: 'old', editionId: 'e-0', editionDate: '2025-03-01' }),
        aPerformance({ matchId: 'ih-1', ...inhouse, seasonId: null }),
        aPerformance({ matchId: 'ih-2', ...inhouse, seasonId: null }),
        aPerformance(),
      ],
      [
        aGame({ matchId: 'old', editionId: 'e-0' }),
        aGame({ matchId: 'ih-1', editionId: 'e-2' }),
        aGame({ matchId: 'ih-2', editionId: 'e-2', matchNumber: 2 }),
        aGame(),
      ],
      [],
    );

    expect(history.map((series) => series.id)).toEqual(['ih-2', 'ih-1', 'm-1', 'old']);
    expect(history[0]?.isSingle).toBe(true);
  });

  it('montre comme un match simple une seule manche au format inconnu, pas un BO3 commencé', () => {
    const only = (series?: EditionGame['series']) =>
      playerHistory([aPerformance()], [aGame(series && { series })], [])[0]?.isSingle;

    expect(only()).toBe(true);
    expect(only({ id: 's-1', round: null, matchday: 1, bestOf: 3 })).toBe(false);
  });

  it('nomme chaque côté d’une manche, même si le joueur a changé d’équipe entre deux', () => {
    const teams = [aPermanentTeam({ tag: 'PHA', name: 'Les Phares' })];
    const [series] = playerHistory(
      [aPerformance(), aPerformance({ matchId: 'm-2', team: 'MAR', result: 'loss' })],
      [aGame(), aGame({ matchId: 'm-2', matchNumber: 2 })],
      teams,
    );
    const players = { teamA: 'PHA', teamB: 'MAR', winnerTeam: 'PHA', lines: [] };

    const named = series?.games.map((game) => nameSides(players, game));

    const expected = { teamA: 'Les Phares', teamB: 'MAR', winnerTeam: 'Les Phares', lines: [] };
    expect(named).toEqual([expected, expected]);
  });

  it('écrit le nom d’une équipe permanente, mais laisse son nom à une équipe d’un soir', () => {
    const teams = [aPermanentTeam({ tag: 'PHA', name: 'Les Phares' })];
    const nameIn = (editionType: HistoryPerformance['editionType']) =>
      playerHistory([aPerformance({ editionType })], [aGame()], teams)[0]?.team;

    expect(nameIn('league_div1')).toBe('Les Phares');
    expect(nameIn('inhouse')).toBe('PHA');
  });
});

describe('filtrer l’historique', () => {
  const HISTORY = playerHistory(
    [
      aPerformance({ matchId: 'd1' }),
      aPerformance({ matchId: 'd1-2', champion: 'Ahri', kills: 0, deaths: 5, assists: 0 }),
      aPerformance({ matchId: 'd2', editionId: 'e-2', editionType: 'league_div2' }),
      aPerformance({
        matchId: 'ih',
        editionId: 'e-3',
        editionType: 'inhouse',
        champion: 'Ahri',
        result: 'loss',
      }),
    ],
    [
      aGame({ matchId: 'd1' }),
      aGame({ matchId: 'd1-2', matchNumber: 2 }),
      aGame({ matchId: 'd2', editionId: 'e-2' }),
      aGame({ matchId: 'ih', editionId: 'e-3', winnerTeam: 'MAR' }),
    ],
    [],
  );
  const ids = (filter: Parameters<typeof filterHistory>[1]) =>
    filterHistory(HISTORY, filter).map((series) => series.id);

  it('garde tout sans filtre', () => {
    expect(ids({ type: null, champion: null })).toHaveLength(3);
  });

  it('réunit les deux divisions sous « Ligue »', () => {
    expect(ids({ type: 'league', champion: null }).sort()).toEqual(['d1', 'd2']);
  });

  it('garde une série dès qu’une manche est jouée avec ce champion', () => {
    expect(ids({ type: null, champion: 'Ahri' }).sort()).toEqual(['d1', 'ih']);
    expect(ids({ type: 'inhouse', champion: 'Ahri' })).toEqual(['ih']);
  });

  it('fait suivre le bilan : avec un champion, seulement ses parties', () => {
    expect(recordOf(HISTORY, null)).toMatchObject({ games: 4, wins: 3, losses: 1 });
    const withAhri = filterHistory(HISTORY, { type: 'league', champion: 'Ahri' });
    expect(recordOf(withAhri, 'Ahri')).toMatchObject({ games: 1, wins: 1, losses: 0, kda: 0 });
  });
});
