import { z } from 'zod';
import { databaseId } from './edition.ts';

const title = z.enum([
  'rookie',
  'regular',
  'veteran',
  'colossus',
  'shadowblade',
  'duelist',
  'reaper',
  'architect',
  'kingmaker',
  'wall',
  'untouchable',
  'phantom',
  'hardcarry',
  'ace',
  'coldblood',
  'closer',
  'tempo',
  'metronome',
  'spearhead',
  'vanguard',
  'ironwill',
  'champion',
  'dominator',
  'risingstar',
  'allstar',
  'prodigy',
  'elite',
  'legend',
  'nomad',
  'wildcard',
]);

const background = z.enum(['desert', 'spice_storm', 'void', 'champion', 'neon_city']);

/** Un compte Riot ; le domaine vérifie sa forme et la liste entière. */
const riotAccount = z.strictObject({ riotId: z.string().max(40), main: z.boolean() });

/**
 * L'entrée de « personnaliser sa carte » (ADR 0055) : seulement ce qui change ;
 * `null` retire un choix. Le serveur reconnaît le joueur lui-même : personne ne
 * désigne la carte d'un autre.
 */
export const customizeCardRequest = z
  .strictObject({
    organizationId: databaseId,
    title: title.nullable().optional(),
    background: background.nullable().optional(),
    riotAccounts: z.array(riotAccount).max(50).optional(),
  })
  .refine(
    (r) => r.title !== undefined || r.background !== undefined || r.riotAccounts !== undefined,
    'Aucun choix à enregistrer.',
  );

export type CustomizeCardRequest = z.infer<typeof customizeCardRequest>;
