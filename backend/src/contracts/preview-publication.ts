import { z } from 'zod';

/** L'entrée de « lire l'aperçu d'une publication » : l'organisation et l'édition (ADR 0012). */
export const previewPublicationRequest = z.strictObject({
  organizationId: z.guid(),
  editionId: z.guid(),
});

export type PreviewPublicationRequest = z.infer<typeof previewPublicationRequest>;
