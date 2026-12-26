import { z } from 'zod';

/** L'entrée de « fusionner deux profils » : le profil en double, et celui qui reste. */
export const mergePlayersRequest = z.strictObject({
  organizationId: z.guid(),
  absorbedId: z.guid(),
  keptId: z.guid(),
});

/** Un identifiant de compte Discord : un nombre de 17 à 20 chiffres (« snowflake »). */
const discordUserId = z
  .string()
  .trim()
  .regex(/^\d{17,20}$/);

/** L'entrée de « lier une carte à Discord » : le compte, ou null pour délier. */
export const linkDiscordAccountRequest = z.strictObject({
  organizationId: z.guid(),
  playerId: z.guid(),
  discordUserId: discordUserId.nullable(),
});

/**
 * L'entrée de « renommer un joueur ». La borne n'arrête qu'un texte démesuré : un pseudo vide ou
 * trop long est refusé par la commande, qui dit pourquoi.
 */
export const renamePlayerRequest = z.strictObject({
  organizationId: z.guid(),
  playerId: z.guid(),
  nickname: z.string().max(1000),
  homonymAccepted: z.boolean(),
});

export type MergePlayersRequest = z.infer<typeof mergePlayersRequest>;
export type LinkDiscordAccountRequest = z.infer<typeof linkDiscordAccountRequest>;
export type RenamePlayerRequest = z.infer<typeof renamePlayerRequest>;
