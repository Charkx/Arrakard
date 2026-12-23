import type { z } from 'zod';
import { databaseId, editionAtVersion } from './edition.ts';

/**
 * L'entrée de la commande « publier une édition » : ses brouillons, tous à la
 * fois, et le MVP de soirée si l'admin en désigne un (ADR 0048).
 */
export const publishEditionRequest = editionAtVersion.extend({
  eventMvpPlayerId: databaseId.optional(),
});

export type PublishEditionRequest = z.infer<typeof publishEditionRequest>;
