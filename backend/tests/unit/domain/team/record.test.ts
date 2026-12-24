import { describe, expect, it } from 'vitest';
import { averageRating, teamRecord, type TeamResult } from '#domain/index.ts';

const aResult = (overrides: Partial<TeamResult> = {}): TeamResult => ({
  won: true,
  isFinal: false,
  inActiveSeason: true,
  ...overrides,
});

describe('le bilan d’une équipe', () => {
  it('est vide sans match', () => {
    expect(teamRecord([])).toEqual({ wins: 0, losses: 0, titles: 0 });
  });

  it('compte les victoires et les défaites de la saison active seulement', () => {
    const results = [
      aResult(),
      aResult({ won: false }),
      aResult({ inActiveSeason: false }),
      aResult({ inActiveSeason: false, won: false }),
    ];

    expect(teamRecord(results)).toMatchObject({ wins: 1, losses: 1 });
  });

  it('compte les finales gagnées de toutes les saisons', () => {
    const results = [
      aResult({ isFinal: true }),
      aResult({ isFinal: true, inActiveSeason: false }),
      aResult({ isFinal: true, won: false }),
    ];

    expect(teamRecord(results).titles).toBe(2);
  });
});

describe('la note moyenne d’une équipe', () => {
  it('manque sans titulaire noté', () => {
    expect(averageRating([])).toBeNull();
  });

  it('s’arrondit à l’entier', () => {
    expect(averageRating([90, 85, 78])).toBe(84);
  });
});
