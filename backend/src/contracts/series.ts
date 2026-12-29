import { z } from 'zod';
import { databaseId } from './edition.ts';

/**
 * Ce qu'un admin dit d'une série (ADR 0074) : son tour, sa journée, et son format s'il n'est pas
 * celui du tour. Ce qui est permis selon l'édition se vérifie dans la commande.
 */
export const seriesDetails = z.strictObject({
  round: z
    .enum(['winnerSemifinal', 'loserRound', 'winnerFinal', 'loserFinal', 'grandFinal'])
    .nullable(),
  matchday: z.int().min(1).max(99).nullable(),
  bestOf: z.literal([1, 3, 5]).optional(),
});

const existingSeries = z.strictObject({ kind: z.literal('existing'), seriesId: databaseId });
const newSeries = seriesDetails.extend({ kind: z.literal('new') });

/** La série d'un match : une de l'édition, ou une nouvelle qu'il ouvre. */
export const seriesChoice = z.discriminatedUnion('kind', [existingSeries, newSeries]);

/** Celle d'un match qu'on corrige : il peut aussi n'en avoir plus aucune. */
export const correctedSeriesChoice = z.discriminatedUnion('kind', [
  existingSeries,
  newSeries,
  z.strictObject({ kind: z.literal('none') }),
]);
