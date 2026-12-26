import { z } from 'zod';

/** Un identifiant de la base : un UUID, sans exiger sa version. */
export const databaseId = z.guid();

/** Une heure (HH:MM) de Paris, telle que l'admin la tape. */
export const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/**
 * L'entrée d'une commande qui vise une édition : l'organisation où l'admin
 * agit, l'édition, et la version qu'il a sous les yeux (ADR 0005).
 */
export const editionAtVersion = z.strictObject({
  organizationId: databaseId,
  editionId: databaseId,
  version: z.int().positive(),
});
