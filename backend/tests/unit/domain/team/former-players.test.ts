import { describe, expect, it } from 'vitest';
import { formerPlayers, type FormerPlayerFacts } from '#domain/index.ts';

type Game = FormerPlayerFacts['games'][number];
type Line = FormerPlayerFacts['performances'][number];

/** Un match gagné par l'équipe de la page. */
const aGame = (matchId: string, overrides: Partial<Game> = {}): Game => ({
  matchId,
  matchNumber: 1,
  editionId: 'ligue',
  editionDate: '2026-03-01',
  seasonId: 's1',
  won: true,
  ...overrides,
});

/** Une performance dans ce match, du côté qui l'a gagné. */
const aLine = (matchId: string, playerId: string, overrides: Partial<Line> = {}): Line => ({
  matchId,
  playerId,
  role: 'MID',
  result: 'win',
  ...overrides,
});

const former = (facts: Partial<FormerPlayerFacts>) =>
  formerPlayers({ games: [], performances: [], rosterIds: [], ...facts });

const idsOf = (facts: Partial<FormerPlayerFacts>) => former(facts).map(({ playerId }) => playerId);

describe('les anciens joueurs d’une équipe', () => {
  it('sont absents tant qu’elle n’a pas joué', () => {
    expect(former({})).toEqual([]);
  });

  it('ont joué pour elle, et non en face, qu’elle ait gagné ou perdu', () => {
    const games = [aGame('m1'), aGame('m2', { won: false })];
    const performances = [
      aLine('m1', 'gagnant'),
      aLine('m1', 'battu', { result: 'loss' }),
      aLine('m2', 'vainqueur'),
      aLine('m2', 'perdant', { result: 'loss' }),
    ];

    expect(idsOf({ games, performances }).toSorted()).toEqual(['gagnant', 'perdant']);
  });

  it('ne sont plus dans son roster', () => {
    const performances = [aLine('m1', 'parti'), aLine('m1', 'resté')];

    expect(idsOf({ games: [aGame('m1')], performances, rosterIds: ['resté'] })).toEqual(['parti']);
  });

  it('n’ont qu’une ligne chacun, avec leurs parties pour elle', () => {
    const games = [aGame('m1'), aGame('m2'), aGame('m3')];
    const performances = [
      aLine('m1', 'parti'),
      aLine('m2', 'parti'),
      aLine('m3', 'parti', { result: 'loss' }),
    ];

    expect(former({ games, performances })).toMatchObject([{ playerId: 'parti', games: 2 }]);
  });

  it('gardent les saisons où ils ont joué pour elle, de la plus récente à la première', () => {
    const games = [
      aGame('m1', { editionId: 'c', editionDate: '2025-03-01', seasonId: 's1' }),
      aGame('m2', { editionId: 'a', editionDate: '2026-03-01', seasonId: 's3' }),
      aGame('m3', { editionId: 'b', editionDate: '2025-09-01', seasonId: 's2' }),
      aGame('m4', { editionId: 'a', editionDate: '2026-03-01', seasonId: 's3' }),
    ];
    const performances = [
      aLine('m1', 'parti'),
      aLine('m2', 'parti'),
      aLine('m3', 'parti', { result: 'loss' }),
      aLine('m4', 'parti'),
    ];

    expect(former({ games, performances })).toMatchObject([{ seasonIds: ['s3', 's1'] }]);
  });

  it('restent visibles s’ils n’ont joué qu’hors saison', () => {
    const games = [aGame('m1', { seasonId: null })];

    expect(former({ games, performances: [aLine('m1', 'parti')] })).toMatchObject([
      { playerId: 'parti', seasonIds: [null] },
    ]);
  });

  it('ont le rôle qu’ils ont le plus joué pour elle', () => {
    const games = [aGame('m1'), aGame('m2'), aGame('m3', { matchNumber: 9 })];
    const performances = [
      aLine('m1', 'parti', { role: 'TOP' }),
      aLine('m2', 'parti', { role: 'TOP' }),
      aLine('m3', 'parti', { role: 'SUP' }),
    ];

    expect(former({ games, performances })).toMatchObject([{ role: 'TOP' }]);
  });

  it('ont, à égalité de parties, le dernier rôle joué', () => {
    const games = [aGame('m1', { matchNumber: 1 }), aGame('m2', { matchNumber: 2 })];
    const performances = [
      aLine('m1', 'parti', { role: 'TOP' }),
      aLine('m2', 'parti', { role: 'SUP' }),
    ];

    expect(former({ games, performances })).toMatchObject([{ role: 'SUP' }]);
  });

  it('se suivent du dernier à avoir joué au premier, même avec moins de parties', () => {
    const games = [
      aGame('m1', { editionId: 'e1', editionDate: '2025-03-01', matchNumber: 1 }),
      aGame('m2', { editionId: 'e1', editionDate: '2025-03-01', matchNumber: 2 }),
      aGame('m3', { editionId: 'e2', editionDate: '2026-03-01' }),
    ];
    const performances = [aLine('m1', 'ancien'), aLine('m2', 'ancien'), aLine('m3', 'récent')];

    expect(idsOf({ games, performances })).toEqual(['récent', 'ancien']);
  });

  it('se suivent, partis après la même édition, du plus de parties au moins', () => {
    const games = [aGame('m1', { matchNumber: 1 }), aGame('m2', { matchNumber: 2 })];
    const performances = [
      aLine('m2', 'a-passager'),
      aLine('m1', 'z-fidèle'),
      aLine('m2', 'z-fidèle'),
    ];

    expect(idsOf({ games, performances })).toEqual(['z-fidèle', 'a-passager']);
  });

  it('ont, entre deux éditions du même jour, le rôle joué dans celle au plus grand identifiant', () => {
    const games = [
      aGame('m1', { editionId: 'e1', matchNumber: 9 }),
      aGame('m2', { editionId: 'e2', matchNumber: 1 }),
    ];
    const performances = [
      aLine('m1', 'parti', { role: 'TOP' }),
      aLine('m2', 'parti', { role: 'SUP' }),
    ];

    expect(former({ games, performances })).toMatchObject([{ role: 'SUP' }]);
  });

  it('gardent le même ordre quel que soit celui de la lecture', () => {
    const performances = [aLine('m1', 'b'), aLine('m1', 'a')];

    expect(idsOf({ games: [aGame('m1')], performances })).toEqual(['a', 'b']);
  });
});
