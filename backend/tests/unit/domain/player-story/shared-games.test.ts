import { describe, expect, it } from 'vitest';
import { sharedGames } from '#domain/player-story/shared-games.ts';
import { aLineup } from '#support/domain/player-story.ts';

describe('les parties communes de deux joueurs', () => {
  it('l’un contre l’autre, comptent les victoires de chacun', () => {
    const lines = [
      ...aLineup('m1', ['vigie'], ['mousse']),
      ...aLineup('m2', ['vigie'], ['mousse']),
      ...aLineup('m3', ['mousse'], ['vigie']),
    ];

    expect(sharedGames(lines, ['vigie', 'mousse']).against).toEqual({ games: 3, wins: [2, 1] });
  });

  it('ensemble, donnent leur bilan commun', () => {
    const lines = [
      ...aLineup('m1', ['vigie', 'hauban'], ['mousse', 'tangon']),
      ...aLineup('m2', ['mousse', 'tangon'], ['vigie', 'hauban']),
      ...aLineup('m3', ['vigie', 'hauban'], ['mousse', 'tangon']),
    ];

    expect(sharedGames(lines, ['vigie', 'hauban']).together).toEqual({
      games: 3,
      wins: 2,
      losses: 1,
    });
  });

  it('dans la même équipe, ne comptent pas l’un contre l’autre', () => {
    const lines = aLineup('m1', ['vigie', 'hauban'], ['mousse', 'tangon']);

    expect(sharedGames(lines, ['vigie', 'hauban']).against).toEqual({ games: 0, wins: [0, 0] });
  });

  it('l’un contre l’autre, comptent même s’ils ne jouaient pas au même rôle', () => {
    const lines = aLineup('m1', ['vigie', 'hauban'], ['mousse', 'tangon']);

    expect(sharedGames(lines, ['vigie', 'tangon']).against.games).toBe(1);
  });

  it('ne changent que de sens quand on inverse les deux joueurs', () => {
    const lines = [
      ...aLineup('m1', ['vigie'], ['mousse']),
      ...aLineup('m2', ['vigie'], ['mousse']),
      ...aLineup('m3', ['mousse'], ['vigie']),
    ];

    expect(sharedGames(lines, ['mousse', 'vigie']).against).toEqual({ games: 3, wins: [1, 2] });
  });

  it('sont à zéro s’ils ne se sont jamais croisés', () => {
    const lines = [...aLineup('m1', ['vigie'], ['hauban']), ...aLineup('m2', ['mousse'], ['foc'])];

    expect(sharedGames(lines, ['vigie', 'mousse'])).toEqual({
      against: { games: 0, wins: [0, 0] },
      together: { games: 0, wins: 0, losses: 0 },
    });
  });
});
