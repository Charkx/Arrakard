import { describe, expect, it } from 'vitest';
import {
  archiveEditionRequest,
  createEditionRequest,
  updateEditionRequest,
} from '#contracts/edition-details.ts';
import { BANNER_PATTERNS } from '#domain/edition/banner.ts';

const ORGANIZATION = '00000000-0000-4000-8000-000000000001';
const ID = '00000000-0000-4000-8000-000000000002';

const IH = {
  organizationId: ORGANIZATION,
  name: ' IH #10 ',
  subtitle: ' Nuit de Bilgewater ',
  type: 'inhouse',
  date: '2026-11-27',
  seasonId: ID,
  prestige: 'normal',
  location: '  ',
  url: null,
  description: null,
  bannerPattern: null,
  streamed: false,
  capacity: null,
  arrakisWon: null,
  participantIds: [],
};

describe('createEditionRequest', () => {
  it('accepte une édition ; retire les espaces et rend null un texte vide', () => {
    expect(createEditionRequest.parse({ ...IH, description: ' Finale ' })).toMatchObject({
      name: 'IH #10',
      subtitle: 'Nuit de Bilgewater',
      location: null,
      description: 'Finale',
    });
  });

  it.each([
    ['un nom vide', { name: ' ' }],
    ['une date qui n’en est pas une', { date: '27/11/2026' }],
    ['une heure sans minutes', { startTime: '20' }],
    ['une heure qui n’existe pas', { startTime: '24:00' }],
    ['une heure de début vide', { startTime: '' }],
    ['un type inconnu', { type: 'scrim' }],
    ['une adresse qui n’est pas un lien web', { url: 'javascript:alert(1)' }],
    ['un participant en double', { participantIds: [ID, ID] }],
    ['un motif hors de la liste', { bannerPattern: 'sunrise' }],
    ['une capacité nulle', { capacity: 0 }],
    ['une capacité qui n’est pas entière', { capacity: 12.5 }],
  ])('refuse %s', (_case, change) => {
    expect(createEditionRequest.safeParse({ ...IH, ...change }).success).toBe(false);
  });

  it.each([
    ['saisie', { startTime: '20:30' }],
    ['retirée', { startTime: null }],
    // Une page ouverte avant la mise en ligne n'envoie pas l'heure (ADR 0067).
    ['absente', {}],
  ])('accepte une heure de début %s, et la rend telle quelle', (_case, change) => {
    const { startTime } = createEditionRequest.parse({ ...IH, ...change });

    expect({ startTime }).toEqual(change);
  });

  it('accepte exactement les motifs du domaine', () => {
    expect(createEditionRequest.shape.bannerPattern.unwrap().options).toEqual(BANNER_PATTERNS);
  });

  it('accepte un motif de la liste, une diffusion et une capacité', () => {
    expect(
      createEditionRequest.parse({ ...IH, bannerPattern: 'snow', streamed: true, capacity: 20 }),
    ).toMatchObject({ bannerPattern: 'snow', streamed: true, capacity: 20 });
  });
});

describe('updateEditionRequest', () => {
  it('demande l’édition et sa version', () => {
    expect(updateEditionRequest.safeParse(IH).success).toBe(false);
    expect(updateEditionRequest.safeParse({ ...IH, editionId: ID, version: 3 }).success).toBe(true);
  });
});

describe('archiveEditionRequest', () => {
  it('refuse une version nulle', () => {
    expect(
      archiveEditionRequest.safeParse({ organizationId: ORGANIZATION, editionId: ID, version: 0 })
        .success,
    ).toBe(false);
  });
});
