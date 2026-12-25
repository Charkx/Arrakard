import {
  leagueDivision,
  parisInstant,
  type Division,
  type ScheduledMatchRuling,
} from '../domain/index.ts';
import { CommandRejected, type Repositories } from './command.ts';
import { editionTakingMatches } from './match-recording.ts';

/** Ce qu'un admin saisit d'un match à venir (glossaire, ADR 0062). */
export interface ScheduledMatchEntry {
  readonly matchday: number;
  /** L'équipe du côté A, puis celle du côté B. */
  readonly teamIds: readonly [string, string];
  /** Le jour (AAAA-MM-JJ) et l'heure (HH:MM) du coup d'envoi, à Paris. */
  readonly date: string;
  readonly time: string;
}

/** Un match à venir tel qu'on le range : son coup d'envoi est un instant ISO. */
export interface ScheduledMatchDetails extends Pick<ScheduledMatchEntry, 'matchday' | 'teamIds'> {
  readonly startsAt: string;
}

/** Ce qu'une commande lit d'un match à venir. */
export interface ScheduledMatchState {
  /** Un match publié l'a joué, d'après le dernier recalcul. */
  readonly played: boolean;
  readonly teamIds: ScheduledMatchDetails['teamIds'];
  /** Null : ni annulé, ni perdu par forfait (ADR 0064). */
  readonly ruling: ScheduledMatchRuling | null;
}

/**
 * Lit et écrit les matchs à venir. Ils appartiennent à leur édition : chaque écriture
 * avance sa version, et refuse par un conflit si elle n'est plus à `version` (ADR 0005).
 */
export interface ScheduledMatchRepository {
  /** Le match à venir de cette édition, ou `undefined` s'il n'y est pas. */
  find(
    organizationId: string,
    editionId: string,
    scheduledMatchId: string,
  ): Promise<ScheduledMatchState | undefined>;
  /** L'ajoute, saisi à cet instant ISO ; rend son identifiant et la nouvelle version. */
  add(
    organizationId: string,
    editionId: string,
    match: ScheduledMatchDetails,
    enteredAt: string,
    version: number,
  ): Promise<{ readonly scheduledMatchId: string; readonly version: number }>;
  /** Le corrige, sans changer l'instant de sa saisie ; rend la nouvelle version. */
  correct(
    organizationId: string,
    editionId: string,
    scheduledMatchId: string,
    match: ScheduledMatchDetails,
    version: number,
  ): Promise<number>;
  /** Le tranche, ou revient en arrière (null) ; rend la nouvelle version. */
  rule(
    organizationId: string,
    editionId: string,
    scheduledMatchId: string,
    ruling: ScheduledMatchRuling | null,
    version: number,
  ): Promise<number>;
  /** Le supprime ; rend la nouvelle version. */
  remove(
    organizationId: string,
    editionId: string,
    scheduledMatchId: string,
    version: number,
  ): Promise<number>;
}

/** Le match à venir visé, et la version de l'édition que l'admin a sous les yeux. */
export interface ScheduledMatchAtVersion {
  readonly editionId: string;
  readonly scheduledMatchId: string;
  readonly version: number;
}

/** La division de cette ligue, si elle reçoit encore des matchs à cette version. */
export async function leagueTakingMatches(
  repositories: Repositories,
  organizationId: string,
  editionId: string,
  version: number,
): Promise<Division> {
  const edition = await editionTakingMatches(repositories, organizationId, editionId, version);
  const division = leagueDivision(edition.type);
  if (division === null) {
    throw new CommandRejected('conflict', 'Seule une ligue a des matchs à venir.');
  }
  return division;
}

/**
 * Vérifie une saisie : l'édition est une ligue qui reçoit encore des matchs, et les deux
 * équipes, différentes, sont de sa division et ne sont pas archivées.
 */
export async function checkedScheduledMatch(
  repositories: Repositories,
  organizationId: string,
  editionId: string,
  version: number,
  { matchday, teamIds, date, time }: ScheduledMatchEntry,
): Promise<ScheduledMatchDetails> {
  const division = await leagueTakingMatches(repositories, organizationId, editionId, version);
  if (teamIds[0] === teamIds[1]) {
    throw new CommandRejected('conflict', 'Un match oppose deux équipes différentes.');
  }
  for (const teamId of teamIds) {
    const team = await repositories.teams.find(organizationId, teamId);
    if (!team) throw new CommandRejected('not_found', `Équipe ${teamId} introuvable.`);
    if (team.archived) throw new CommandRejected('conflict', 'Une de ces équipes est archivée.');
    if (!team.divisions.includes(division)) {
      throw new CommandRejected('conflict', 'Une de ces équipes n’est pas dans cette division.');
    }
  }
  return { matchday, teamIds, startsAt: parisInstant(date, time) };
}

/** Ce match à venir, s'il est bien dans cette édition. */
export async function findScheduledMatch(
  { scheduledMatches }: Repositories,
  organizationId: string,
  { editionId, scheduledMatchId }: ScheduledMatchAtVersion,
): Promise<ScheduledMatchState> {
  const found = await scheduledMatches.find(organizationId, editionId, scheduledMatchId);
  if (!found) {
    throw new CommandRejected('not_found', `Match à venir ${scheduledMatchId} introuvable.`);
  }
  return found;
}
