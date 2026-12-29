import { z } from 'zod';
import { databaseId, editionAtVersion } from './edition.ts';
import { recordMatchRequest } from './record-match.ts';
import { correctedSeriesChoice } from './series.ts';

/**
 * L'entrée de « corriger un match » : lequel, et sa feuille entière (ADR 0049).
 * `isFinal` est obligatoire : l'oublier retirerait la finale sans le dire.
 */
export const correctMatchRequest = recordMatchRequest.extend({
  matchId: databaseId,
  isFinal: z.boolean(),
  /** Sa série ; absente, il garde la sienne (ADR 0074). */
  series: correctedSeriesChoice.optional(),
});

export type CorrectMatchRequest = z.infer<typeof correctMatchRequest>;

/** L'entrée de « supprimer un match » (ADR 0049). */
export const deleteMatchRequest = editionAtVersion.extend({ matchId: databaseId });

export type DeleteMatchRequest = z.infer<typeof deleteMatchRequest>;
