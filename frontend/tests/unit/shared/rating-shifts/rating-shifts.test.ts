import { describe, expect, it } from 'vitest';
import { byImpact } from '#src/shared/rating-shifts/rating-shifts.ts';
import { aShift } from '#support/site-data.ts';

const names = (shifts: readonly { readonly nickname: string }[]) =>
  shifts.map(({ nickname }) => nickname);

const STILL = aShift({ nickname: 'Vigie', ratingBefore: 99, ratingAfter: 99 });
const LOST = aShift({ nickname: 'Récif', ratingBefore: 66, ratingAfter: null });
const NEW = aShift({ nickname: 'Écume', ratingBefore: null, ratingAfter: 62 });
const UP = aShift({ nickname: 'Misaine', ratingBefore: 70, ratingAfter: 74 });
const DOWN = aShift({ nickname: 'Hauban', ratingBefore: 99, ratingAfter: 90 });

describe('ranger l’avant/après des joueurs', () => {
  it('met d’abord les notes qui apparaissent ou disparaissent, puis les plus grands écarts, et les notes inchangées à la fin', () => {
    const shifts = byImpact([STILL, NEW, UP, LOST, DOWN]);

    expect(names(shifts)).toEqual(['Récif', 'Écume', 'Hauban', 'Misaine', 'Vigie']);
  });

  it('à écart égal, met d’abord la meilleure note, puis suit l’ordre des pseudos', () => {
    const shifts = byImpact([
      aShift({ nickname: 'Écume', ratingBefore: 75, ratingAfter: 70 }),
      aShift({ nickname: 'Amarre', ratingBefore: 75, ratingAfter: 70 }),
      aShift({ nickname: 'Vigie', ratingBefore: 85, ratingAfter: 80 }),
    ]);

    expect(names(shifts)).toEqual(['Vigie', 'Amarre', 'Écume']);
  });
});
