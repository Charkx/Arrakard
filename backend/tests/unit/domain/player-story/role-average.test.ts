import { describe, expect, it } from 'vitest';
import { compareToRole, roleAverage, type RolePeer } from '#domain/player-story/role-average.ts';

const aPlayer = (playerId: string, overrides: Partial<RolePeer> = {}): RolePeer => ({
  playerId,
  role: 'JGL',
  archived: false,
  impact: 70,
  consistency: 70,
  clutch: 70,
  games: 10,
  wins: 5,
  kills: 20,
  deaths: 10,
  assists: 20,
  ...overrides,
});

describe('la moyenne d’un rôle', () => {
  it('fait la moyenne des sous-notes, et le KDA et le winrate sur les totaux', () => {
    const season = [
      aPlayer('vigie', { impact: 90, consistency: 61 }),
      aPlayer('tangon', { games: 30, wins: 21, kills: 60, deaths: 40, assists: 50 }),
    ];

    expect(roleAverage(season, 'JGL')).toEqual({
      impact: 80,
      consistency: 66,
      clutch: 70,
      kda: 3,
      winrate: 65,
    });
  });

  it('ne compte que les joueurs classés de ce rôle', () => {
    const season = [
      aPlayer('vigie'),
      aPlayer('tangon'),
      aPlayer('grappin', { role: 'TOP', impact: 99 }),
      aPlayer('mousse', { games: 4, impact: 99 }),
      aPlayer('ancien', { archived: true, impact: 99 }),
    ];

    expect(roleAverage(season, 'JGL')?.impact).toBe(70);
  });

  it('arrondit le KDA au dixième une seule fois, depuis sa valeur exacte', () => {
    // 34 / 22 = 1,545… : arrondi d'abord au centième, il deviendrait 1,6.
    const peer = { kills: 10, deaths: 11, assists: 7 };

    expect(roleAverage([aPlayer('vigie', peer), aPlayer('tangon', peer)], 'JGL')?.kda).toBe(1.5);
  });

  it('manque tant qu’il n’y a pas deux joueurs classés à comparer', () => {
    expect(roleAverage([aPlayer('vigie')], 'JGL')).toBeNull();
  });
});

describe('un joueur comparé à son rôle', () => {
  it('se place à côté de la moyenne de son rôle, lui compris', () => {
    const season = [
      aPlayer('vigie', { impact: 90, kills: 30, wins: 8 }),
      aPlayer('tangon'),
      aPlayer('grappin', { role: 'TOP', impact: 99 }),
    ];

    expect(compareToRole(season, 'vigie')).toEqual({
      role: 'JGL',
      player: { impact: 90, consistency: 70, clutch: 70, kda: 5, winrate: 80 },
      average: { impact: 80, consistency: 70, clutch: 70, kda: 4.5, winrate: 65 },
    });
  });

  it('se compare aussi sans être classé, mais ne compte pas dans la moyenne', () => {
    const season = [aPlayer('mousse', { games: 2, impact: 62 }), aPlayer('a'), aPlayer('b')];

    expect(compareToRole(season, 'mousse')).toMatchObject({
      player: { impact: 62 },
      average: { impact: 70 },
    });
  });

  it.each([
    ['sans moyenne à son rôle', [aPlayer('vigie')]],
    ['absent de la saison', [aPlayer('a'), aPlayer('b')]],
  ])('ne se compare pas %s', (_case, season) => {
    expect(compareToRole(season, 'vigie')).toBeNull();
  });
});
