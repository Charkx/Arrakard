import { describe, expect, it } from 'vitest';
import {
  followChannelRequest,
  reorderFollowedChannelsRequest,
  unfollowChannelRequest,
} from '#contracts/index.ts';

const organizationId = '00000000-0000-4000-8000-000000000001';

describe('les entrées des chaînes suivies', () => {
  it('acceptent une chaîne telle que l’admin l’écrit : le serveur dira si elle convient', () => {
    const body = { organizationId, channel: 'https://www.twitch.tv/Arrakis_Esport' };

    expect(followChannelRequest.parse(body)).toEqual(body);
  });

  it.each([
    ['un texte vide', { channel: '  ' }],
    ['un texte sans fin', { channel: 'a'.repeat(201) }],
    ['aucune chaîne', {}],
  ])('refusent %s', (_case, input) => {
    expect(followChannelRequest.safeParse({ organizationId, ...input }).success).toBe(false);
  });

  it('acceptent une chaîne à retirer, et un ordre avec la liste qu’il remplace', () => {
    const removal = { organizationId, login: 'un' };
    const order = { organizationId, before: ['un', 'deux'], after: ['deux', 'un'] };

    expect(unfollowChannelRequest.parse(removal)).toEqual(removal);
    expect(reorderFollowedChannelsRequest.parse(order)).toEqual(order);
  });

  it('refusent un ordre sans la liste qu’il remplace', () => {
    const input = { organizationId, after: ['deux', 'un'] };

    expect(reorderFollowedChannelsRequest.safeParse(input).success).toBe(false);
  });
});
