import { describe, expect, it } from 'vitest';
import { moments, type StoryScope } from '#domain/player-story/moments.ts';
import type { PlayerTitle } from '#domain/player-story/titles.ts';
import { aGame, games } from '#support/domain/player-story.ts';

/** Des matchs sans rien à en retenir. */
const plain = { kills: 0, assists: 0, durationSeconds: 0 };

/** Un match d'une saison d'avant : ce n'est donc pas sa première. */
const BEFORE = aGame({ ...plain, editionId: 'avant', editionDate: '2025-01-10' });

const TITLE: PlayerTitle = {
  editionId: 'coupe',
  editionType: 'tournament',
  editionDate: '2026-03-01',
  seasonId: 's1',
  teamTag: null,
};

/** Toute une carrière, sauf si le test dit le contraire. */
const momentsOf = (scope: Pick<StoryScope, 'games'> & Partial<StoryScope>) =>
  moments({ allGames: scope.games, titles: [], ...scope });

/** Chaque moment, et le numéro de son match. */
const summary = (scope: Parameters<typeof momentsOf>[0]) =>
  momentsOf(scope).map((m) => ('game' in m ? [m.kind, m.game.matchNumber] : [m.kind]));

describe('les moments forts d’un joueur', () => {
  it('commencent par son tout premier match', () => {
    const played = games(3, plain).toReversed();

    expect(summary({ games: played })).toEqual([['firstGame', 1]]);
  });

  it('ne montrent pas son premier match dans une saison où il avait déjà joué avant', () => {
    const played = games(2, plain);

    expect(summary({ games: played, allGames: [...played, BEFORE] })).toEqual([]);
  });

  it('passent son dernier titre devant tout le reste', () => {
    const older = { ...TITLE, editionId: 'ancienne' };

    const found = momentsOf({ games: games(1, plain), titles: [TITLE, older] });

    expect(found.map(({ kind }) => kind)).toEqual(['lastTitle', 'firstGame']);
    expect(found[0]).toEqual({ kind: 'lastTitle', title: TITLE });
  });

  it('retiennent sa plus belle partie avant ses autres records, une défaite comptant moitié moins', () => {
    const [lost, won, killer] = games(3, plain);
    const played = [
      { ...aGame(lost), result: 'loss' as const, kills: 10, deaths: 1, assists: 8 },
      { ...aGame(won), kills: 4, deaths: 1, assists: 6 },
      { ...aGame(killer), kills: 15, deaths: 9 },
    ];

    expect(summary({ games: played, allGames: [BEFORE, ...played] })).toEqual([
      ['bestGame', 2],
      ['mostKills', 3],
      ['mostAssists', 1],
    ]);
  });

  it('retiennent le plus de kills, le plus d’assists et la partie la plus longue', () => {
    const [first, ...others] = games(6, plain);
    const played = [
      { ...aGame(first), assists: 9 },
      ...others.map((game, i) => ({
        ...game,
        kills: [0, 12, 3, 0, 0][i] ?? 0,
        assists: [0, 0, 7, 8, 0][i] ?? 0,
        deaths: [1, 9, 1, 9, 1][i] ?? 1,
        durationSeconds: [0, 900, 0, 0, 2400][i] ?? 0,
      })),
    ];

    expect(summary({ games: played.slice(1), allGames: played })).toEqual([
      ['bestGame', 4],
      ['mostKills', 3],
      ['mostAssists', 5],
      ['longestGame', 6],
    ]);
  });

  it('ne montrent un match qu’une fois', () => {
    const played = games(1, { ...plain, kills: 12, assists: 15 });

    expect(summary({ games: played, allGames: [BEFORE, ...played] })).toEqual([['bestGame', 1]]);
  });

  it('passent un record déjà montré par son match, sans présenter le deuxième comme le premier', () => {
    const [one, two] = games(2, plain);
    const played = [
      { ...aGame(one), kills: 12, assists: 15 },
      { ...aGame(two), assists: 9 },
    ];

    const kinds = momentsOf({ games: played, allGames: [BEFORE, ...played] }).map((m) => m.kind);

    expect(kinds).not.toContain('mostAssists');
  });

  it('laissent le record au premier match à égalité', () => {
    const played = games(3, { ...plain, kills: 8 }).toReversed();

    expect(summary({ games: played, allGames: [BEFORE, ...played] })).toEqual([
      ['bestGame', 1],
      ['mostKills', 2],
    ]);
  });

  it('laissent le premier match porter aussi un record sous cinq parties, pas au-delà', () => {
    const played = (count: number) =>
      games(count, plain).map((game) => (game.matchNumber === 1 ? { ...game, kills: 9 } : game));

    expect(summary({ games: played(4) })).toEqual([
      ['firstGame', 1],
      ['bestGame', 1],
    ]);
    expect(summary({ games: played(5) })).toEqual([['firstGame', 1]]);
  });

  it('disent combien de champions il a joués, à partir de trois', () => {
    const played = (...champions: string[]) =>
      champions.map((champion, i) => aGame({ ...plain, champion, matchNumber: i + 1 }));

    expect(momentsOf({ games: played('Vi', 'Viego', 'Sejuani', 'Vi') })).toContainEqual({
      kind: 'manyChampions',
      champions: 3,
    });
    expect(summary({ games: played('Vi', 'Viego') })).toEqual([['firstGame', 1]]);
  });

  it('sont quatre au plus', () => {
    const played = games(6).map((game, i) => ({ ...game, champion: `C${String(i)}`, kills: i }));

    expect(summary({ games: played, titles: [TITLE] })).toEqual([
      ['lastTitle'],
      ['firstGame', 1],
      ['bestGame', 6],
      ['mostAssists', 2],
    ]);
  });
});
