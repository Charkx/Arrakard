import { describe, expect, it } from 'vitest';
import { shiftCounts } from '#src/features/admin/simulation.ts';
import { aShift } from '#support/site-data.ts';

describe('compter ce qu’une formule changerait', () => {
  it('sépare les hausses, les baisses, les paliers et les notes qui apparaissent ou disparaissent', () => {
    const counts = shiftCounts([
      aShift({ ratingBefore: 70, ratingAfter: 74 }),
      aShift({ ratingBefore: 79, ratingAfter: 81, tierBefore: 'silver', tierAfter: 'gold' }),
      aShift({ ratingBefore: 90, ratingAfter: 88, tierBefore: 'elite', tierAfter: 'gold' }),
      aShift({ ratingBefore: 75, ratingAfter: 75 }),
      aShift({ ratingBefore: 66, ratingAfter: null, tierBefore: 'bronze', tierAfter: null }),
      aShift({ ratingBefore: null, ratingAfter: 62, tierBefore: null, tierAfter: 'bronze' }),
    ]);

    expect(counts).toEqual({ up: 2, down: 1, tierChanges: 2, unrated: 1, newlyRated: 1 });
  });
});
