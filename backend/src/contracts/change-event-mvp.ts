import type { z } from 'zod';
import { databaseId, editionAtVersion } from './edition.ts';

/**
 * L'entrée de « changer le MVP de soirée » (ADR 0050) : null le retire. Le
 * champ est obligatoire : l'oublier ne doit pas le retirer.
 */
export const changeEventMvpRequest = editionAtVersion.extend({
  eventMvpPlayerId: databaseId.nullable(),
});

export type ChangeEventMvpRequest = z.infer<typeof changeEventMvpRequest>;
