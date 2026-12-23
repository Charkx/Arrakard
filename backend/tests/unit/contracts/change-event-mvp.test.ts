import { describe, expect, it } from 'vitest';
import { changeEventMvpRequest } from '#contracts/change-event-mvp.ts';

const ID = '00000000-0000-4000-8000-000000000002';
const TARGET = { organizationId: ID, editionId: ID, version: 1 };

describe('changeEventMvpRequest', () => {
  it('demande un joueur, ou null pour retirer le MVP', () => {
    expect(changeEventMvpRequest.safeParse({ ...TARGET, eventMvpPlayerId: ID }).success).toBe(true);
    expect(changeEventMvpRequest.safeParse({ ...TARGET, eventMvpPlayerId: null }).success).toBe(
      true,
    );
  });

  it('refuse un MVP oublié : ce n’est pas un retrait', () => {
    expect(changeEventMvpRequest.safeParse(TARGET).success).toBe(false);
  });
});
