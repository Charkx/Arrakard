import { describe, expect, it } from 'vitest';
import { readRulesSimulationRequest } from '#contracts/index.ts';
import { RATING_RULES } from '#domain/index.ts';

const BODY = { organizationId: '00000000-0000-4000-8000-000000000001', rules: 'e1_e2' };

describe('readRulesSimulationRequest', () => {
  it('connaît exactement les formules du domaine', () => {
    expect(readRulesSimulationRequest.shape.rules.options).toEqual(Object.keys(RATING_RULES));
  });

  it('accepte une organisation et une formule', () => {
    expect(readRulesSimulationRequest.parse(BODY)).toEqual(BODY);
  });

  it.each([
    ['une formule inconnue', { rules: 'e3' }],
    ['aucune formule', { rules: undefined }],
    ['une organisation qui n’est pas un identifiant', { organizationId: 'arrakis' }],
    // Une formule se choisit, elle ne se règle pas (ADR 0060).
    ['un réglage de la formule', { kdaWeight: 3 }],
  ])('refuse %s', (_case, change) => {
    expect(readRulesSimulationRequest.safeParse({ ...BODY, ...change }).success).toBe(false);
  });
});
