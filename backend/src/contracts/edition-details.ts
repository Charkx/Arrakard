import { z } from 'zod';
import { editionAtVersion, timeOfDay } from './edition.ts';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((text) => (text === '' ? null : text))
    .nullable();

/** Ce qu'un admin saisit d'une édition, à la création comme à la modification. */
export const editionDetails = {
  organizationId: z.guid(),
  name: z.string().trim().min(1).max(80),
  subtitle: optionalText(80),
  type: z.enum([
    'league_div1',
    'league_div2',
    'inhouse',
    'tournament',
    'lan',
    'external_lan',
    'external_event',
  ]),
  date: z.iso.date(),
  // Absente, elle ne change pas : une page ouverte avant sa mise en ligne ne l'envoie pas (ADR 0067).
  startTime: timeOfDay.nullable().optional(),
  seasonId: z.guid().nullable(),
  prestige: z.enum(['normal', 'premium', 'championship']),
  location: optionalText(120),
  url: z.url({ protocol: /^https?$/ }).nullable(),
  description: optionalText(2000),
  // Les motifs du domaine (`BANNER_PATTERNS`) : un contrat ne dépend d'aucune couche (ADR 0026).
  bannerPattern: z
    .enum(['dunes', 'waves', 'storm', 'moon', 'snow', 'city', 'hexagons', 'ice'])
    .nullable(),
  streamed: z.boolean(),
  capacity: z.int().min(1).max(10_000).nullable(),
  arrakisWon: z.boolean().nullable(),
  participantIds: z
    .array(z.guid())
    .refine((ids) => new Set(ids).size === ids.length, 'Participant en double.'),
};

/** L'entrée de « créer une édition ». */
export const createEditionRequest = z.strictObject(editionDetails);

/** L'entrée de « modifier une édition », à la version que l'admin a sous les yeux. */
export const updateEditionRequest = z.strictObject({
  ...editionDetails,
  editionId: z.guid(),
  version: z.int().min(1),
});

/** L'entrée de « archiver une édition ». */
export const archiveEditionRequest = editionAtVersion;

export type CreateEditionRequest = z.infer<typeof createEditionRequest>;
export type UpdateEditionRequest = z.infer<typeof updateEditionRequest>;
export type ArchiveEditionRequest = z.infer<typeof archiveEditionRequest>;
