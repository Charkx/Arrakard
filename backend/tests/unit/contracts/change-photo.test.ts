import { describe, expect, it } from 'vitest';
import { changePhotoRequest } from '#contracts/index.ts';

const organizationId = '00000000-0000-4000-8000-000000000001';

describe('l’entrée de « retirer ou remettre sa photo »', () => {
  it.each([true, false])('dit seulement si la photo se montre (%s)', (shown) => {
    expect(changePhotoRequest.parse({ organizationId, shown })).toEqual({ organizationId, shown });
  });

  it.each([
    ['sans choix', {}],
    ['une adresse d’image', { shown: true, url: 'https://exemple.test/photo.png' }],
    ['le joueur d’un autre', { shown: false, playerId: organizationId }],
  ])('refuse %s', (_case, input) => {
    expect(changePhotoRequest.safeParse({ organizationId, ...input }).success).toBe(false);
  });
});
