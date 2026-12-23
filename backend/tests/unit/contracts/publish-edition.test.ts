import { describe, expect, it } from 'vitest';
import { publishEditionRequest } from '#contracts/index.ts';

const VALID = {
  organizationId: '00000000-0000-4000-8000-000000000001',
  editionId: '00000000-0000-4000-8000-00000000b001',
  version: 1,
};

describe('publishEditionRequest', () => {
  it('accepte une publication sans MVP, ou avec', () => {
    const withMvp = { ...VALID, eventMvpPlayerId: '00000000-0000-4000-8000-00000000d001' };

    expect(publishEditionRequest.parse(VALID)).toEqual(VALID);
    expect(publishEditionRequest.parse(withMvp)).toEqual(withMvp);
  });

  it.each([
    ['un MVP qui n’est pas un identifiant', { ...VALID, eventMvpPlayerId: 'Zéphyr' }],
    ['un champ en trop', { ...VALID, winnerTeam: 'ARK' }],
  ])('refuse %s', (_case, body) => {
    expect(publishEditionRequest.safeParse(body).success).toBe(false);
  });
});
