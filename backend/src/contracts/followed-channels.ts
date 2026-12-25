import { z } from 'zod';

/** Une liste de chaînes, telle que la page l'a lue ou la demande. La commande la compare à la vraie. */
const logins = z.array(z.string().max(25));

/**
 * L'entrée de « suivre une chaîne » : son nom ou son adresse, tels que l'admin les écrit.
 * La commande juge le texte, pour expliquer son refus.
 */
export const followChannelRequest = z.strictObject({
  organizationId: z.guid(),
  channel: z.string().trim().min(1).max(200),
});

/** L'entrée de « ne plus suivre une chaîne ». */
export const unfollowChannelRequest = z.strictObject({
  organizationId: z.guid(),
  login: z.string().max(25),
});

/** L'entrée de « changer l'ordre des chaînes » : la liste que l'admin a lue, et la nouvelle. */
export const reorderFollowedChannelsRequest = z.strictObject({
  organizationId: z.guid(),
  before: logins,
  after: logins,
});

export type FollowChannelRequest = z.infer<typeof followChannelRequest>;
export type UnfollowChannelRequest = z.infer<typeof unfollowChannelRequest>;
export type ReorderFollowedChannelsRequest = z.infer<typeof reorderFollowedChannelsRequest>;
