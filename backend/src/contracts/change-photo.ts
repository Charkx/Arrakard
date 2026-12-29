import { z } from 'zod';
import { databaseId } from './edition.ts';

/**
 * L'entrée de « retirer ou remettre sa photo » (ADR 0075). Ni adresse ni joueur : le serveur
 * reconnaît le joueur et trouve sa photo lui-même.
 */
export const changePhotoRequest = z.strictObject({
  organizationId: databaseId,
  shown: z.boolean(),
});

export type ChangePhotoRequest = z.infer<typeof changePhotoRequest>;
