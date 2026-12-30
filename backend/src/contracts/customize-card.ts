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

const badge = z.enum([
  'winner',
  'champion',
  'backToBack',
  'tripleCrown',
  'eventMvp',
  'flawless',
  'carnage',
  'unbeaten',
  'untouchable',
  'finalist',
  'globetrotter',
  'surgeon',
  'executioner',
  'fortress',
  'steady',
  'tycoon',
  'blitz',
  'marathoner',
  'altruist',
  'streak',
  'specialist',
  'chameleon',
  'veteran',
  'lan',
  'playmaker',
  'matchMvp',
  'workhorse',
  'podium',
  'attendee',
]);

/** Un compte Riot ; le domaine vérifie sa forme et la liste entière. */
const riotAccount = z.strictObject({ riotId: z.string().max(40), main: z.boolean() });

/**
 * L'entrée de « personnaliser sa carte » (ADR 0055) : seulement ce qui change ;
 * `null` retire un choix, et une liste vide rend à la carte ses badges les plus rares. Le serveur reconnaît le joueur lui-même : personne ne
 * désigne la carte d'un autre.
 */
export const customizeCardRequest = z
  .strictObject({
    organizationId: databaseId,
    title: title.nullable().optional(),
    background: background.nullable().optional(),
    /** Le serveur vérifie que le joueur les a (ADR 0078). */
    badges: z.array(badge).max(3).optional(),
    riotAccounts: z.array(riotAccount).max(50).optional(),
  })
  .refine(
    (r) =>
      r.title !== undefined ||
      r.background !== undefined ||
      r.badges !== undefined ||
      r.riotAccounts !== undefined,
    'Aucun choix à enregistrer.',
  );

export type CustomizeCardRequest = z.infer<typeof customizeCardRequest>;
