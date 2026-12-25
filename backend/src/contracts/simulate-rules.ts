import { z } from 'zod';
import { publishPatchNoteRequest } from './patch-note.ts';

/** L'entrée de « simuler une formule » : une formule que l'on pourrait publier, rien d'autre. */
export const readRulesSimulationRequest = z.strictObject({
  organizationId: z.guid(),
  rules: publishPatchNoteRequest.shape.rules,
});

export type ReadRulesSimulationRequest = z.infer<typeof readRulesSimulationRequest>;
