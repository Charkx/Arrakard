import type { MatchEntry } from '#domain/index.ts';
import type { CommandHarness } from './command-harness.ts';

const side = (playerId: string, champion: string, kills: number) => ({
  playerId,
  champion,
  kills,
  deaths: 2,
  assists: 5,
  gold: 9500,
});

/**
 * Une feuille de match de cinq lignes, Noxus contre Ionia, gagnée par Ionia :
 * les cinq premiers joueurs côté A, les cinq suivants côté B.
 */
export const matchEntry = (ids: readonly string[]): MatchEntry => ({
  durationSeconds: 1930,
  winner: 'B',
  teams: ['Noxus', 'Ionia'],
  lines: (['TOP', 'JGL', 'MID', 'ADC', 'SUP'] as const).map((role, i) => ({
    role,
    sides: [side(ids[i] ?? '', 'Ornn', i), side(ids[i + 5] ?? '', 'Sion', i + 1)],
  })),
});

/** La même feuille, avec ce champion au JGL du côté B. */
export const withChampion = (entry: MatchEntry, champion: string): MatchEntry => ({
  ...entry,
  lines: entry.lines.map((line) =>
    line.role === 'JGL'
      ? { ...line, sides: [line.sides[0], { ...line.sides[1], champion }] as const }
      : line,
  ),
});

/** Crée l'organisation d'essai, son admin, prêt à agir, et dix joueurs sans match. */
export async function startWithPlayers({ seed, addPlayers }: CommandHarness) {
  const { organizationId, adminId, memberId } = await seed();
  const ids = await addPlayers(organizationId, 10);
  return { organizationId, actor: { userId: adminId, organizationId }, memberId, ids };
}

/**
 * Donne le titre de MVP de soirée comme la v1 le faisait : sans vérifier que le
 * joueur a joué l'édition. `publicationId` est la publication qui le désigne.
 */
export const giveV1EventMvp = (
  { services }: CommandHarness,
  organizationId: string,
  editionId: string,
  playerId: string,
  publicationId: string | null = null,
): Promise<void> =>
  services.unitOfWork.run(organizationId, ({ editions }) =>
    editions.setEventMvp(organizationId, editionId, { playerId, publicationId }),
  );
