import { z } from 'zod';
import { databaseId, editionAtVersion } from './edition.ts';

/**
 * L'entrée de « saisir un match à venir » (ADR 0062). La date et l'heure sont celles de
 * Paris, telles que l'admin les tape : le serveur en fait un instant.
 */
export const scheduleMatchRequest = editionAtVersion.extend({
  matchday: z.int().min(1).max(99),
  teamIds: z.tuple([databaseId, databaseId]),
  date: z.iso.date(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

/** L'entrée de « corriger un match à venir » : lequel, et sa saisie entière. */
export const correctScheduledMatchRequest = scheduleMatchRequest.extend({
  scheduledMatchId: databaseId,
});

/** L'entrée de « supprimer un match à venir ». */
export const deleteScheduledMatchRequest = editionAtVersion.extend({
  scheduledMatchId: databaseId,
});

/** L'entrée de « trancher un match à venir » (ADR 0064) : sa décision, ou null pour revenir en arrière. */
export const ruleScheduledMatchRequest = deleteScheduledMatchRequest.extend({
  ruling: z
    .discriminatedUnion('kind', [
      z.strictObject({ kind: z.literal('cancelled') }),
      z.strictObject({ kind: z.literal('forfeit'), teamId: databaseId }),
    ])
    .nullable(),
});

export type ScheduleMatchRequest = z.infer<typeof scheduleMatchRequest>;
export type CorrectScheduledMatchRequest = z.infer<typeof correctScheduledMatchRequest>;
export type RuleScheduledMatchRequest = z.infer<typeof ruleScheduledMatchRequest>;
export type DeleteScheduledMatchRequest = z.infer<typeof deleteScheduledMatchRequest>;
