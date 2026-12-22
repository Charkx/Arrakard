import { z } from 'zod';

/** L'entrée de « ouvrir une saison » : son nom, son année et, si on la connaît, sa fin prévue. */
export const openSeasonRequest = z.strictObject({
  organizationId: z.guid(),
  name: z.string().trim().min(1).max(80),
  year: z.int().min(2000).max(2100),
  plannedEndDate: z.iso.date().nullable().default(null),
});

/** L'entrée de « clôturer une saison ». */
export const closeSeasonRequest = z.strictObject({
  organizationId: z.guid(),
  seasonId: z.guid(),
});

/** L'entrée de « prévoir la fin d'une saison » : sa date, ou null pour l'effacer. */
export const planSeasonEndRequest = z.strictObject({
  organizationId: z.guid(),
  seasonId: z.guid(),
  plannedEndDate: z.iso.date().nullable(),
});

export type OpenSeasonRequest = z.infer<typeof openSeasonRequest>;
export type CloseSeasonRequest = z.infer<typeof closeSeasonRequest>;
export type PlanSeasonEndRequest = z.infer<typeof planSeasonEndRequest>;
