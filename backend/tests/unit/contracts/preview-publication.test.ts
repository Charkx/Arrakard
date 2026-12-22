import { describe, expect, it } from 'vitest';
import { previewPublicationRequest } from '#contracts/index.ts';

const ORGANIZATION_ID = '00000000-0000-4000-8000-000000000001';
const EDITION_ID = '00000000-0000-4000-8000-00000000b001';

describe('previewPublicationRequest', () => {
  it('accepte une organisation et une édition', () => {
    expect(
      previewPublicationRequest.parse({ organizationId: ORGANIZATION_ID, editionId: EDITION_ID }),
    ).toEqual({ organizationId: ORGANIZATION_ID, editionId: EDITION_ID });
  });

  it('refuse une édition manquante ou qui n’est pas un identifiant', () => {
    expect(previewPublicationRequest.safeParse({ organizationId: ORGANIZATION_ID }).success).toBe(
      false,
    );
    expect(
      previewPublicationRequest.safeParse({ organizationId: ORGANIZATION_ID, editionId: 'e1' })
        .success,
    ).toBe(false);
  });

  it('refuse un champ inconnu', () => {
    expect(
      previewPublicationRequest.safeParse({
        organizationId: ORGANIZATION_ID,
        editionId: EDITION_ID,
        version: 1,
      }).success,
    ).toBe(false);
  });
});
