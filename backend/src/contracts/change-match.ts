import type { z } from 'zod';
import { databaseId, editionAtVersion } from './edition.ts';
import { recordMatchRequest } from './record-match.ts';

/** L'entrée de « corriger un match » : lequel, et sa feuille entière (ADR 0049). */
export const correctMatchRequest = recordMatchRequest.extend({ matchId: databaseId });

export type CorrectMatchRequest = z.infer<typeof correctMatchRequest>;

/** L'entrée de « supprimer un match » (ADR 0049). */
export const deleteMatchRequest = editionAtVersion.extend({ matchId: databaseId });

export type DeleteMatchRequest = z.infer<typeof deleteMatchRequest>;
