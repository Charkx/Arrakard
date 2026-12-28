import { describe, expect, it } from 'vitest';
import { performancesFrom } from '#support/domain/builders.ts';
import { explainRating, nextTierOf } from '#domain/index.ts';

/** Une explication de note dont le calcul donne cette valeur, avant le plancher. */
function calculatedAt(ratingBeforeFloor: number) {
  const breakdown = explainRating(
    performancesFrom({ role: 'JGL', games: 3, wins: 1, kills: 17, deaths: 29, assists: 24 }),
  );
  if (!breakdown.steps) throw new Error('Un joueur qui a joué a des étapes de calcul.');
  return { ...breakdown, steps: { ...breakdown.steps, ratingBeforeFloor } };
}

describe('nextTierOf', () => {
  it('sous le plancher, compte les points depuis la note calculée : à 52, il en manque 18', () => {
    expect(nextTierOf(calculatedAt(52))).toMatchObject({ tier: 'silver', pointsMissing: 18 });
  });

  it.each([
    [52, 0],
    [59, 0],
    [60, 0],
    [65, 0.5],
    [69, 0.9],
    [70, 0],
    [83, 0.3],
    [89, 0.9],
  ])('une note calculée de %i a fait %f du chemin, qui part de 60', (calculated, expected) => {
    expect(nextTierOf(calculatedAt(calculated))?.progress).toBeCloseTo(expected);
  });

  it.each([52, 59])('donne la note calculée quand le plancher la retient, à %i', (calculated) => {
    expect(nextTierOf(calculatedAt(calculated))?.flooredFrom).toBe(calculated);
  });

  it.each([60, 69, 70])('ne parle pas du plancher à %i, qu’il ne retient pas', (calculated) => {
    expect(nextTierOf(calculatedAt(calculated))?.flooredFrom).toBeNull();
  });

  it.each([
    [59, 'silver', 11],
    [60, 'silver', 10],
    [69, 'silver', 1],
    [70, 'gold', 10],
    [78, 'gold', 2],
    [80, 'elite', 10],
    [89, 'elite', 1],
  ] as const)(
    'une note calculée de %i vise le palier %s, à %i points',
    (calculated, tier, points) => {
      expect(nextTierOf(calculatedAt(calculated))).toMatchObject({ tier, pointsMissing: points });
    },
  );

  it.each([90, 99])('un joueur Élite, à %i, n’a aucun palier suivant', (calculated) => {
    expect(nextTierOf(calculatedAt(calculated))).toBeNull();
  });

  it('un joueur sans partie part de 60 : l’Argent est à 10 points, sans plancher en jeu', () => {
    expect(nextTierOf(explainRating([]))).toEqual({
      tier: 'silver',
      pointsMissing: 10,
      progress: 0,
      flooredFrom: null,
    });
  });
});
