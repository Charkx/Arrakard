import { describe, expect, it } from 'vitest';
import { averageRating } from '#domain/index.ts';

describe('la note moyenne d’une équipe', () => {
  it('manque sans titulaire noté', () => {
    expect(averageRating([])).toBeNull();
  });

  it('s’arrondit à l’entier', () => {
    expect(averageRating([90, 85, 78])).toBe(84);
  });
});
