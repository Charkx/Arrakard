import { z } from 'zod';

/** Un tag d'équipe : 2 à 4 majuscules (« ARK »), mis en majuscules. */
const teamTag = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2,4}$/);

const teamName = z.string().trim().min(1).max(80);

/** Les divisions d'une équipe, peut-être aucune. */
const teamDivisions = z
  .array(z.enum(['div1', 'div2']))
  .refine((divisions) => new Set(divisions).size === divisions.length, 'Division en double.');

/** L'entrée de « créer une équipe » : son tag, son nom et ses divisions. */
export const createTeamRequest = z.strictObject({
  organizationId: z.guid(),
  tag: teamTag,
  name: teamName,
  divisions: teamDivisions,
});

/** L'entrée de « transférer un joueur » : sa nouvelle place, ou null s'il quitte son équipe. */
export const transferPlayerRequest = z.strictObject({
  organizationId: z.guid(),
  playerId: z.guid(),
  to: z.strictObject({ teamId: z.guid(), status: z.enum(['starter', 'sub', 'coach']) }).nullable(),
});

/** L'entrée de « changer la couleur d'une équipe » (#rrggbb), ou null pour la retirer. */
export const changeTeamColorRequest = z.strictObject({
  organizationId: z.guid(),
  teamId: z.guid(),
  color: z
    .string()
    .toLowerCase()
    .regex(/^#[0-9a-f]{6}$/)
    .nullable(),
});

/**
 * Un peu plus que 512 Kio en base64 : une image démesurée est refusée avant d'être décodée. À peine
 * trop lourde, elle passe, et la commande dit pourquoi elle la refuse.
 */
const MAX_LOGO_TEXT = 700_000;

/**
 * L'entrée de « changer le logo d'une équipe » : l'image en base64, ou null pour la retirer. Son
 * poids et son type sont une règle du domaine (`readLogo`), que la commande vérifie.
 */
export const changeTeamLogoRequest = z.strictObject({
  organizationId: z.guid(),
  teamId: z.guid(),
  image: z
    .base64()
    .max(MAX_LOGO_TEXT)
    .transform((text) => Uint8Array.from(atob(text), (byte) => byte.charCodeAt(0)))
    .nullable(),
});

/** L'entrée de « changer les divisions d'une équipe » : toutes celles qu'elle a désormais. */
export const changeTeamDivisionsRequest = z.strictObject({
  organizationId: z.guid(),
  teamId: z.guid(),
  divisions: teamDivisions,
});

/** L'entrée de « renommer une équipe » : son nouveau tag, son nouveau nom, ou les deux. */
export const renameTeamRequest = z.strictObject({
  organizationId: z.guid(),
  teamId: z.guid(),
  tag: teamTag,
  name: teamName,
});

/** L'entrée de « archiver une équipe ». */
export const archiveTeamRequest = z.strictObject({
  organizationId: z.guid(),
  teamId: z.guid(),
});

/** L'entrée de « restaurer une équipe » archivée. */
export const restoreTeamRequest = z.strictObject({
  organizationId: z.guid(),
  teamId: z.guid(),
});

export type CreateTeamRequest = z.infer<typeof createTeamRequest>;
export type TransferPlayerRequest = z.infer<typeof transferPlayerRequest>;
export type ChangeTeamColorRequest = z.infer<typeof changeTeamColorRequest>;
export type ChangeTeamLogoRequest = z.infer<typeof changeTeamLogoRequest>;
export type ChangeTeamDivisionsRequest = z.infer<typeof changeTeamDivisionsRequest>;
export type RenameTeamRequest = z.infer<typeof renameTeamRequest>;
export type ArchiveTeamRequest = z.infer<typeof archiveTeamRequest>;
export type RestoreTeamRequest = z.infer<typeof restoreTeamRequest>;
