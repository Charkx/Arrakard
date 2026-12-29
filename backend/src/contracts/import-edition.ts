import { z } from 'zod';
import { editionAtVersion } from './edition.ts';
import { seriesDetails } from './series.ts';

/** Une cellule de la feuille, telle que la bibliothèque Excel la lit. */
const cell = z.union([z.string().max(200), z.number(), z.boolean(), z.null()]);

/** Ce que l'admin a décidé des cas que l'import ne reconnaît pas seul (ADR 0039). */
const decisions = z.strictObject({
  /** Par clé de pseudo : le relier à un joueur existant, ou créer un joueur. */
  names: z.record(
    z.string().max(80),
    z.discriminatedUnion('kind', [
      z.strictObject({ kind: z.literal('existing'), playerId: z.guid() }),
      z.strictObject({ kind: z.literal('new') }),
    ]),
  ),
  /** Par tag : créer l'équipe, l'ignorer, ou la relier à une équipe connue ou créée ici. */
  unknownTeams: z.record(
    z.string().max(16),
    z.union([z.enum(['create', 'ignore']), z.strictObject({ linkTo: z.string().min(2).max(16) })]),
  ),
  /** Par joueur : appliquer son transfert, ou l'ignorer. */
  transfers: z.record(z.guid(), z.enum(['apply', 'ignore'])),
  /** Les numéros, dans le fichier, des matchs de la finale (ADR 0047). */
  finalMatches: z.array(z.int().min(0)).max(100).optional(),
  /** Les séries, chacune avec les numéros de ses matchs dans le fichier (ADR 0074). */
  series: z
    .array(seriesDetails.extend({ matches: z.array(z.int().min(0)).min(1).max(5) }))
    .max(100)
    .optional(),
});

/**
 * L'entrée d'« importer un fichier Excel » : les lignes de la feuille, chacune
 * avec son numéro dans le fichier. La forme seulement, avec des bornes contre
 * un fichier démesuré ; ce que veulent dire les colonnes se lit dans le
 * domaine (`parseNumberedStatsSheet`).
 */
export const importEditionRequest = editionAtVersion.extend({
  decisions: decisions.optional(),
  rows: z
    .array(
      z.strictObject({
        line: z.int().min(1).max(100_000),
        cells: z
          .record(z.string().max(40), cell)
          .refine((cells) => Object.keys(cells).length <= 64, 'Trop de colonnes.'),
      }),
    )
    .min(1)
    .max(2000),
});

export type ImportEditionRequest = z.infer<typeof importEditionRequest>;
