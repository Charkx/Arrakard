import { describe, expect, it } from 'vitest';
import {
  registerRequest,
  removeRegistrationRequest,
  unregisterRequest,
} from '#contracts/registration.ts';
import { DESIRED_ROLES } from '#domain/edition/registration.ts';

const ID = '00000000-0000-4000-8000-000000000001';
const TARGET = { organizationId: ID, editionId: ID };

describe('registerRequest', () => {
  it('accepte tous les rôles souhaités du domaine', () => {
    for (const role of DESIRED_ROLES) {
      expect(registerRequest.parse({ ...TARGET, role })).toEqual({ ...TARGET, role });
    }
  });

  it.each([
    ['un rôle inconnu', { ...TARGET, role: 'JUNGLE' }],
    ['sans rôle', TARGET],
    ['une édition mal formée', { ...TARGET, editionId: 'e-1', role: 'TOP' }],
    // Le serveur sait qui envoie : personne ne désigne le compte à inscrire.
    ['le compte d’un autre', { ...TARGET, role: 'TOP', discordUserId: '900000000000000001' }],
    ['un pseudo choisi', { ...TARGET, role: 'TOP', pseudo: 'Usurpateur' }],
  ])('refuse %s', (_case, body) => {
    expect(registerRequest.safeParse(body).success).toBe(false);
  });
});

describe('unregisterRequest', () => {
  it('ne prend que l’édition', () => {
    expect(unregisterRequest.safeParse(TARGET).success).toBe(true);
    expect(unregisterRequest.safeParse({ ...TARGET, discordUserId: '9' }).success).toBe(false);
  });
});

describe('removeRegistrationRequest', () => {
  const REMOVAL = { ...TARGET, registrationId: ID };

  it('désigne une inscription d’une édition', () => {
    expect(removeRegistrationRequest.parse(REMOVAL)).toEqual(REMOVAL);
  });

  it.each([
    ['sans inscription', TARGET],
    ['une inscription mal formée', { ...REMOVAL, registrationId: 'r-1' }],
    // Le journal recopie l'entrée : elle ne porte ni compte Discord, ni nom.
    ['un compte Discord', { ...REMOVAL, discordUserId: '900000000000000001' }],
  ])('refuse %s', (_case, body) => {
    expect(removeRegistrationRequest.safeParse(body).success).toBe(false);
  });
});
