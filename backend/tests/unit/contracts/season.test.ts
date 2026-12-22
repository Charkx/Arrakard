import { describe, expect, it } from 'vitest';
import { closeSeasonRequest, openSeasonRequest, planSeasonEndRequest } from '#contracts/season.ts';

const ORGANIZATION = '00000000-0000-4000-8000-000000000001';

describe('openSeasonRequest', () => {
  it('accepte un nom et une année, sans les espaces autour du nom', () => {
    expect(
      openSeasonRequest.parse({ organizationId: ORGANIZATION, name: ' Saison 4 ', year: 2027 }),
    ).toEqual({ organizationId: ORGANIZATION, name: 'Saison 4', year: 2027, plannedEndDate: null });
  });

  it('accepte une fin prévue', () => {
    expect(
      openSeasonRequest.parse({
        organizationId: ORGANIZATION,
        name: 'Saison 4',
        year: 2027,
        plannedEndDate: '2027-01-04',
      }).plannedEndDate,
    ).toBe('2027-01-04');
  });

  it.each([
    ['un nom vide', { name: '   ', year: 2027 }],
    ['une année décimale', { name: 'Saison 4', year: 2027.5 }],
    ['une année absurde', { name: 'Saison 4', year: 27 }],
    ['sans année', { name: 'Saison 4' }],
    [
      'une fin prévue qui n’est pas une date',
      { name: 'Saison 4', year: 2027, plannedEndDate: '04/01/2027' },
    ],
  ])('refuse %s', (_case, body) => {
    expect(openSeasonRequest.safeParse({ organizationId: ORGANIZATION, ...body }).success).toBe(
      false,
    );
  });
});

describe('closeSeasonRequest', () => {
  it('refuse une saison qui n’est pas un identifiant', () => {
    expect(
      closeSeasonRequest.safeParse({ organizationId: ORGANIZATION, seasonId: 'Saison 3' }).success,
    ).toBe(false);
  });
});

describe('planSeasonEndRequest', () => {
  const SEASON = '00000000-0000-4000-8000-000000000002';

  it('accepte une date, ou null pour effacer la fin prévue', () => {
    for (const plannedEndDate of ['2027-01-04', null]) {
      expect(
        planSeasonEndRequest.safeParse({
          organizationId: ORGANIZATION,
          seasonId: SEASON,
          plannedEndDate,
        }).success,
      ).toBe(true);
    }
  });

  it('demande la date, même nulle', () => {
    expect(
      planSeasonEndRequest.safeParse({ organizationId: ORGANIZATION, seasonId: SEASON }).success,
    ).toBe(false);
  });
});
