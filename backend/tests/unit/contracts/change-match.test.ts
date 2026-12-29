import { describe, expect, it } from 'vitest';
import { correctMatchRequest, deleteMatchRequest } from '#contracts/change-match.ts';
import { recordMatchRequest } from '#contracts/record-match.ts';

const ID = '00000000-0000-4000-8000-000000000002';
const TARGET = { organizationId: ID, editionId: ID, version: 1, matchId: ID };
const side = { playerId: ID, champion: 'Ornn', kills: 1, deaths: 2, assists: 3, gold: 9000 };
const SHEET = {
  durationSeconds: 1930,
  winner: 'A',
  isFinal: false,
  teams: ['Noxus', 'Ionia'],
  lines: ['TOP', 'JGL', 'MID', 'ADC', 'SUP'].map((role) => ({ role, sides: [side, side] })),
};

describe('correctMatchRequest', () => {
  it('demande le match à corriger et sa feuille entière', () => {
    expect(correctMatchRequest.safeParse({ ...TARGET, ...SHEET }).success).toBe(true);
    expect(correctMatchRequest.safeParse(TARGET).success).toBe(false);
    expect(correctMatchRequest.safeParse({ ...TARGET, ...SHEET, matchId: 'm1' }).success).toBe(
      false,
    );
  });

  it('refuse une feuille qui ne dit pas si le match est la finale', () => {
    expect(correctMatchRequest.safeParse({ ...TARGET, ...SHEET, isFinal: undefined }).success).toBe(
      false,
    );
  });

  it('peut sortir le match de sa série, ce qu’une saisie ne dit pas', () => {
    const series = { kind: 'none' };

    expect(correctMatchRequest.parse({ ...TARGET, ...SHEET, series }).series).toEqual(series);
    expect(
      recordMatchRequest.safeParse({
        organizationId: ID,
        editionId: ID,
        version: 1,
        ...SHEET,
        series,
      }).success,
    ).toBe(false);
  });
});

describe('deleteMatchRequest', () => {
  it('demande le match à supprimer, et rien d’autre', () => {
    expect(deleteMatchRequest.safeParse(TARGET).success).toBe(true);
    expect(deleteMatchRequest.safeParse({ ...TARGET, matchId: undefined }).success).toBe(false);
    expect(deleteMatchRequest.safeParse({ ...TARGET, ...SHEET }).success).toBe(false);
  });
});
