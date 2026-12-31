import { describe, expect, it } from 'vitest';
import { averagesShift, playerAverages, type AveragedGame } from '#domain/player-story/averages.ts';

const aLine = (overrides: Partial<AveragedGame> = {}): AveragedGame => ({
  result: 'win',
  kills: 5,
  deaths: 3,
  assists: 8,
  gold: 12_000,
  durationSeconds: 1800,
  ...overrides,
});

describe('les moyennes par partie d’un joueur', () => {
  it('manquent à qui n’a joué aucune partie', () => {
    expect(playerAverages([])).toBeNull();
  });

  it('se calculent sur les totaux, et s’arrondissent comme la page les montre', () => {
    const games = [
      aLine(),
      aLine({ result: 'loss', kills: 2, deaths: 7, assists: 4, gold: 10_000 }),
      aLine({ kills: 9, deaths: 0, assists: 3, gold: 15_000, durationSeconds: 2100 }),
    ];

    expect(playerAverages(games)).toEqual({
      killsPerGame: 5.3,
      deathsPerGame: 3.3,
      assistsPerGame: 5,
      kda: 3.1,
      winrate: 67,
      goldPerMinute: 389,
      minutesPerGame: 32,
    });
  });

  it('arrondissent le KDA une seule fois, depuis sa valeur exacte', () => {
    // 17 / 11 = 1,545… : arrondi d'abord au centième, il deviendrait 1,6.
    expect(playerAverages([aLine({ kills: 10, deaths: 11, assists: 7 })])?.kda).toBe(1.5);
  });

  it('laissent de côté un or ou une durée inconnus, au lieu de compter zéro', () => {
    const games = [aLine(), aLine({ gold: 0 }), aLine({ durationSeconds: 0 })];

    expect(playerAverages(games)).toMatchObject({ goldPerMinute: 400, minutesPerGame: 30 });
  });

  it('se taisent sur l’or et la durée quand aucune partie ne les a', () => {
    expect(playerAverages([aLine({ gold: 0, durationSeconds: 0 })])).toMatchObject({
      goldPerMinute: null,
      minutesPerGame: null,
    });
  });
});

describe('l’écart entre deux saisons d’un joueur', () => {
  it('est celui des deux valeurs affichées', () => {
    expect(averagesShift({ kda: 3.9, winrate: 57 }, { kda: 4.2, winrate: 50 })).toEqual({
      kda: -0.3,
      winrate: 7,
    });
  });
});
