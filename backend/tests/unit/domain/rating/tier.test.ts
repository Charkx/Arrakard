import { describe, expect, it } from 'vitest';
import { isHigherTier, TIER_RANGES, tierOf, tierProgress } from '#domain/index.ts';

describe('tierOf', () => {
  it.each([
    [60, 'bronze'],
    [69, 'bronze'],
    [70, 'silver'],
    [79, 'silver'],
    [80, 'gold'],
    [89, 'gold'],
    [90, 'elite'],
    [99, 'elite'],
  ] as const)('une note de %i donne le palier %s', (rating, tier) => {
    expect(tierOf(rating)).toBe(tier);
  });
});

describe('les bornes des paliers', () => {
  it('vont du palier le plus bas au plus haut, sans borne basse au Bronze ni borne haute à l’Élite', () => {
    expect(TIER_RANGES).toEqual([
      { tier: 'bronze', from: null, below: 70 },
      { tier: 'silver', from: 70, below: 80 },
      { tier: 'gold', from: 80, below: 90 },
      { tier: 'elite', from: 90, below: null },
    ]);
  });
});

describe('tierProgress', () => {
  it.each([
    [60, 0],
    [65, 0.5],
    [69, 0.9],
    [70, 0],
    [83, 0.3],
    [89, 0.9],
  ])('une note de %i a fait %f du chemin vers le palier suivant', (rating, expected) => {
    expect(tierProgress(rating)).toBeCloseTo(expected);
  });

  it.each([90, 99])('un joueur Élite, à %i, n’a plus de palier à atteindre', (rating) => {
    expect(tierProgress(rating)).toBeNull();
  });
});

describe('comparer deux paliers', () => {
  it.each([
    ['silver', 'bronze'],
    ['gold', 'silver'],
    ['elite', 'gold'],
    ['elite', 'bronze'],
  ] as const)('%s est plus haut que %s, et pas l’inverse', (higher, lower) => {
    expect(isHigherTier(higher, lower)).toBe(true);
    expect(isHigherTier(lower, higher)).toBe(false);
  });

  it('un palier n’est pas plus haut que lui-même', () => {
    expect(isHigherTier('gold', 'gold')).toBe(false);
  });
});
