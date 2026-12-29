import { z } from 'zod';
import { databaseId, editionAtVersion } from './edition.ts';
import { seriesDetails } from './series.ts';

/** L'entrée de « corriger une série » (ADR 0074) : laquelle, et tout ce qu'on dit d'elle. */
export const correctSeriesRequest = editionAtVersion.extend({
  seriesId: databaseId,
  ...seriesDetails.shape,
});

export type CorrectSeriesRequest = z.infer<typeof correctSeriesRequest>;
