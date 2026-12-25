import { z } from 'zod';

/** L'entrée de « publier une note de patch » : la formule, et ce qu'on en dit à la communauté. */
export const publishPatchNoteRequest = z.strictObject({
  organizationId: z.guid(),
  rules: z.enum(['v1', 'e1_e2']),
  title: z.string().trim().min(1).max(80),
  reason: z.string().trim().min(1).max(2000),
  changeBefore: z.string().trim().min(1).max(300),
  changeAfter: z.string().trim().min(1).max(300),
});

export type PublishPatchNoteRequest = z.infer<typeof publishPatchNoteRequest>;
