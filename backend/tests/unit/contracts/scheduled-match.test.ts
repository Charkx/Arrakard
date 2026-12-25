import { describe, expect, it } from 'vitest';
import {
  correctScheduledMatchRequest,
  deleteScheduledMatchRequest,
  ruleScheduledMatchRequest,
  scheduleMatchRequest,
} from '#contracts/scheduled-match.ts';

const id = (n: number) => `00000000-0000-4000-8000-00000000000${String(n)}`;
const BODY = {
  organizationId: id(1),
  editionId: id(2),
  version: 4,
  matchday: 3,
  teamIds: [id(3), id(4)],
  date: '2026-12-18',
  time: '21:00',
};

describe('scheduleMatchRequest', () => {
  it('accepte une journée, deux équipes, un jour et une heure', () => {
    expect(scheduleMatchRequest.parse(BODY)).toEqual(BODY);
  });

  it.each([
    ['une journée zéro', { matchday: 0 }],
    ['une journée à virgule', { matchday: 1.5 }],
    ['une journée 100', { matchday: 100 }],
    ['une seule équipe', { teamIds: [id(3)] }],
    ['trois équipes', { teamIds: [id(3), id(4), id(5)] }],
    ['une date impossible', { date: '2026-02-30' }],
    ['une heure impossible', { time: '24:00' }],
    ['une heure sans zéro', { time: '9:00' }],
    ['un champ en trop', { played: true }],
  ])('refuse %s', (_case, change) => {
    expect(scheduleMatchRequest.safeParse({ ...BODY, ...change }).success).toBe(false);
  });
});

describe('correctScheduledMatchRequest et deleteScheduledMatchRequest', () => {
  it('disent quel match à venir', () => {
    const target = { organizationId: id(1), editionId: id(2), version: 4, scheduledMatchId: id(5) };

    expect(
      correctScheduledMatchRequest.safeParse({ ...BODY, scheduledMatchId: id(5) }).success,
    ).toBe(true);
    expect(correctScheduledMatchRequest.safeParse(BODY).success).toBe(false);
    expect(deleteScheduledMatchRequest.parse(target)).toEqual(target);
    expect(
      deleteScheduledMatchRequest.safeParse({ ...target, scheduledMatchId: 'x' }).success,
    ).toBe(false);
  });
});

describe('ruleScheduledMatchRequest', () => {
  const target = { organizationId: id(1), editionId: id(2), version: 4, scheduledMatchId: id(5) };

  it.each([
    ['annulé', { kind: 'cancelled' }],
    ['forfait', { kind: 'forfeit', teamId: id(3) }],
    ['retour en arrière', null],
  ])('accepte : %s', (_case, ruling) => {
    expect(ruleScheduledMatchRequest.parse({ ...target, ruling })).toEqual({ ...target, ruling });
  });

  it.each([
    ['aucune décision', {}],
    ['une décision inconnue', { ruling: { kind: 'postponed' } }],
    ['un forfait sans équipe', { ruling: { kind: 'forfeit' } }],
    ['un match annulé avec une équipe forfait', { ruling: { kind: 'cancelled', teamId: id(3) } }],
  ])('refuse %s', (_case, change) => {
    expect(ruleScheduledMatchRequest.safeParse({ ...target, ...change }).success).toBe(false);
  });
});
