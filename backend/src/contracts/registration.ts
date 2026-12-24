import { z } from 'zod';
import { databaseId } from './edition.ts';

/**
 * L'entrée de « se désinscrire » (ADR 0054) : l'édition seulement. Le serveur
 * reconnaît le membre lui-même : personne ne désigne le compte d'un autre.
 */
export const unregisterRequest = z.strictObject({
  organizationId: databaseId,
  editionId: databaseId,
});

/** L'entrée de « s'inscrire », ou de changer de rôle : l'édition et le rôle souhaité. */
export const registerRequest = unregisterRequest.extend({
  role: z.enum(['TOP', 'JGL', 'MID', 'ADC', 'SUP', 'FILL']),
});

export type UnregisterRequest = z.infer<typeof unregisterRequest>;
export type RegisterRequest = z.infer<typeof registerRequest>;
