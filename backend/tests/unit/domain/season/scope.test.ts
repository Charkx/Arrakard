import { describe, expect, it } from 'vitest';
import { seasonScope } from '#domain/season/scope.ts';

describe('seasonScope', () => {
  it('un match de la saison active est dans la saison active', () => {
    expect(seasonScope('s-3', 's-3')).toBe('active');
  });

  it('un match d’une autre saison est d’une saison clôturée : une seule saison est ouverte', () => {
    expect(seasonScope('s-2', 's-3')).toBe('closed');
  });

  it('entre deux saisons, toutes les saisons sont clôturées', () => {
    expect(seasonScope('s-3', null)).toBe('closed');
  });

  it.each([['s-3'], [null]])(
    'un match sans saison est hors saison, que la saison active soit %s',
    (activeSeasonId) => {
      expect(seasonScope(null, activeSeasonId)).toBe('offSeason');
    },
  );
});
