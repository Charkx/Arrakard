import { describe, expect, it } from 'vitest';
import { encounters } from '#domain/player-story/encounters.ts';
import { aLineup } from '#support/domain/player-story.ts';

describe('les rencontres d’un joueur', () => {
  it('comptent les parties jouées et gagnées à ses côtés', () => {
    const lines = [
      ...aLineup('m1', ['vigie', 'hauban'], ['mousse', 'tangon']),
      ...aLineup('m2', ['mousse', 'tangon'], ['vigie', 'hauban']),
    ];

    expect(encounters(lines, 'vigie').teammates).toEqual([
      { playerId: 'hauban', role: 'JGL', games: 2, wins: 1, losses: 1 },
    ]);
  });

  it('n’ont en face que l’adversaire du même rôle, et comptent ses victoires à lui', () => {
    const lines = [
      ...aLineup('m1', ['vigie', 'hauban'], ['mousse', 'tangon']),
      ...aLineup('m2', ['vigie', 'hauban'], ['mousse', 'tangon'], 'B'),
      ...aLineup('m3', ['hauban', 'vigie'], ['mousse', 'tangon']),
    ];

    expect(encounters(lines, 'vigie').opponents).toEqual([
      { playerId: 'mousse', role: 'TOP', games: 2, wins: 1, losses: 1 },
      { playerId: 'tangon', role: 'JGL', games: 1, wins: 1, losses: 0 },
    ]);
  });

  it('montrent chacun au rôle qu’il a le plus joué dans ces parties', () => {
    const lines = [
      ...aLineup('m1', ['vigie', 'hauban', 'foc'], []),
      ...aLineup('m2', ['vigie', 'foc', 'hauban'], []),
      ...aLineup('m3', ['vigie', 'foc', 'hauban'], []),
    ];

    const roles = encounters(lines, 'vigie').teammates.map(({ playerId, role }) => [
      playerId,
      role,
    ]);

    expect(roles).toEqual([
      ['foc', 'JGL'],
      ['hauban', 'MID'],
    ]);
  });

  it('se suivent par parties, puis par victoires, puis dans un ordre fixe', () => {
    const lines = [
      ...aLineup('m1', ['vigie', 'peu', 'perdant', 'souvent'], [], 'B'),
      ...aLineup('m2', ['vigie', 'b', 'a', 'souvent'], []),
    ];

    const order = encounters(lines, 'vigie').teammates.map(({ playerId }) => playerId);

    expect(order).toEqual(['souvent', 'a', 'b', 'perdant', 'peu']);
  });
});
