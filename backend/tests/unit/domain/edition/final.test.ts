import { describe, expect, it } from 'vitest';
import { finalConflict } from '#domain/edition/final.ts';

describe('finalConflict', () => {
  it('ne trouve rien à redire sans finale, ni à une finale en un match', () => {
    expect(finalConflict([])).toBeNull();
    expect(finalConflict([['Noxus', 'Ionia']])).toBeNull();
  });

  it('accepte des manches entre les deux mêmes équipes, côtés inversés et casse comprises', () => {
    expect(
      finalConflict([
        ['Noxus', 'Ionia'],
        ['ionia', ' NOXUS '],
      ]),
    ).toBeNull();
  });

  it('rend les deux premières affiches qui n’opposent pas les mêmes équipes', () => {
    expect(
      finalConflict([
        ['Noxus', 'Ionia'],
        ['Ionia', 'Noxus'],
        ['Noxus', 'Demacia'],
      ]),
    ).toEqual([
      ['Noxus', 'Ionia'],
      ['Noxus', 'Demacia'],
    ]);
  });
});
