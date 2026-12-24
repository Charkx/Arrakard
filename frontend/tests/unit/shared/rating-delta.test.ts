import { describe, expect, it } from 'vitest';
import { ratingDelta } from '#src/shared/rating-delta.ts';

describe('l’évolution d’une note', () => {
  it.each([
    ['une hausse', 80, 77, 3],
    ['une baisse', 73, 75, -2],
    ['une note qui n’a pas bougé', 75, 75, 0],
    ['une première note, sans note d’avant', 80, null, 0],
  ])('%s', (_case, rating, previousRating, expected) => {
    expect(ratingDelta({ rating, previousRating })).toBe(expected);
  });

  it('vaut 0 quand la note d’avant n’est pas donnée', () => {
    expect(ratingDelta({ rating: 80 })).toBe(0);
  });
});
