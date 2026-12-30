import { describe, expect, it } from 'vitest';
import { roleAverage, type RatedPlayer } from '#domain/player-story/role-average.ts';

const aPlayer = (playerId: string, overrides: Partial<RatedPlayer> = {}): RatedPlayer => ({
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

  it('manque tant qu’il n’y a pas deux joueurs classés à comparer', () => {
    expect(roleAverage([aPlayer('vigie')], 'JGL')).toBeNull();
  });
});
