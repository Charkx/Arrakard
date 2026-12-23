import { describe, expect, it } from 'vitest';
import { tierProgress } from '#src/features/player/player.ts';

describe('le chemin fait vers le palier suivant', () => {
  it.each([
    ['au premier point de l’Or', 80, 'gold', { tier: 'elite', pointsMissing: 10 }, 0],
    ['à 83, en Or', 83, 'gold', { tier: 'elite', pointsMissing: 7 }, 30],
    ['au plancher de 60, en Bronze', 60, 'bronze', { tier: 'silver', pointsMissing: 10 }, 0],
    ['à 65, en Bronze', 65, 'bronze', { tier: 'silver', pointsMissing: 5 }, 50],
  ] as const)('%s', (_case, rating, tier, next, expected) => {
    expect(tierProgress(rating, tier, next)).toBeCloseTo(expected);
  });
});
