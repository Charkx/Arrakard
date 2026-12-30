import { describe, expect, it } from 'vitest';
import { firstTeamSeason, playedForTeam } from '#domain/index.ts';

describe('les joueurs d’une équipe dans un match', () => {
  it.each([
    ['vainqueurs', 'gagné', true, 'win', true],
    ['perdants', 'gagné', true, 'loss', false],
    ['perdants', 'perdu', false, 'loss', true],
    ['vainqueurs', 'perdu', false, 'win', false],
  ] as const)('les %s d’un match %s', (_players, _match, won, result, isOwn) => {
    expect(playedForTeam({ won }, { result })).toBe(isOwn);
  });
});

describe('la première saison d’une équipe', () => {
  const aGame = (editionId: string, editionDate: string, seasonId: string | null) => ({
    editionId,
    editionDate,
    seasonId,
    matchNumber: 1,
  });

  it('est celle de son premier match, quel que soit l’ordre de la lecture', () => {
    const games = [aGame('b', '2026-05-01', 's2'), aGame('a', '2025-05-01', 's1')];

    expect(firstTeamSeason(games)).toBe('s1');
  });

  it('passe les matchs sans saison', () => {
    const games = [aGame('a', '2025-05-01', null), aGame('b', '2026-05-01', 's2')];

    expect(firstTeamSeason(games)).toBe('s2');
  });

  it('manque sans match, ou si aucun n’a de saison', () => {
    expect(firstTeamSeason([])).toBeNull();
    expect(firstTeamSeason([aGame('a', '2025-05-01', null)])).toBeNull();
  });
});
