import { describe, expect, it } from 'vitest';
import { publishPatchNoteRequest } from '#contracts/patch-note.ts';
import { RATING_RULES } from '#domain/index.ts';

const BODY = {
  organizationId: '00000000-0000-4000-8000-000000000001',
  rules: 'e1_e2',
  title: 'Les In House sortent de la note',
  reason: 'Une soirée se joue pour le plaisir.',
  changeBefore: 'Les In House comptent',
  changeAfter: 'Les In House ne comptent plus',
};

describe('publishPatchNoteRequest', () => {
  it('connaît exactement les formules du domaine', () => {
    expect(publishPatchNoteRequest.shape.rules.options).toEqual(Object.keys(RATING_RULES));
  });

  it('accepte une note de patch complète, sans les espaces autour', () => {
    expect(publishPatchNoteRequest.parse({ ...BODY, title: `  ${BODY.title} ` })).toEqual(BODY);
  });

  it.each([
    ['une formule inconnue', { rules: 'e3' }],
    ['un titre vide', { title: '   ' }],
    ['un titre trop long', { title: 'a'.repeat(81) }],
    ['aucun pourquoi', { reason: '' }],
    ['aucune règle d’avant', { changeBefore: '' }],
    ['aucune règle d’après', { changeAfter: '' }],
    // Le numéro et la date se déduisent : personne ne les saisit.
    ['un numéro de formule', { formulaNumber: 2 }],
    ['une date', { publishedAt: '2026-01-01T00:00:00.000Z' }],
  ])('refuse %s', (_case, change) => {
    expect(publishPatchNoteRequest.safeParse({ ...BODY, ...change }).success).toBe(false);
  });
});
