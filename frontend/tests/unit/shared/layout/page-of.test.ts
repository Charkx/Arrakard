import { describe, expect, it } from 'vitest';
import { pageOf } from '#src/shared/layout/page-of.ts';

const items = Array.from({ length: 10 }, (_, i) => i + 1);

describe('la page que demande l’adresse', () => {
  it('montre huit éléments, puis le reste', () => {
    expect(pageOf(items, null)).toEqual({ page: 1, count: 2, shown: items.slice(0, 8) });
    expect(pageOf(items, '2')).toEqual({ page: 2, count: 2, shown: [9, 10] });
  });

  it.each([
    ['99', 2],
    ['-3', 1],
    ['0', 1],
    ['abc', 1],
  ])('ramène « %s » à une page qui existe', (asked, page) => {
    expect(pageOf(items, asked).page).toBe(page);
  });

  it('compte une page pour une liste vide', () => {
    expect(pageOf([], null)).toEqual({ page: 1, count: 1, shown: [] });
  });
});
