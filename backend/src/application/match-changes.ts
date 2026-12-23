import { CommandRejected, type Repositories } from './command.ts';
import { checkVersion } from './edition-checks.ts';
import type { EditionState } from './editions.ts';

/** Le match qu'un admin corrige ou supprime, et la version de l'édition qu'il a sous les yeux. */
export interface MatchAtVersion {
  readonly editionId: string;
  readonly matchId: string;
  readonly version: number;
}

/** Ce que rend une correction ou une suppression ; `version` est la nouvelle. */
export interface MatchChangeOutcome extends MatchAtVersion {
  /** Le MVP de soirée n'a plus aucun match dans l'édition : il a perdu son titre. */
  readonly eventMvpRemoved: boolean;
}

/**
 * L'édition de ce match, à cette version. Une saison clôturée ne refuse rien
 * ici : on y corrige et on y supprime encore des matchs (ADR 0049).
 */
export async function editionWithMatch(
  { editions }: Repositories,
  organizationId: string,
  { editionId, matchId, version }: MatchAtVersion,
): Promise<EditionState> {
  const edition = await editions.find(organizationId, editionId);
  if (!edition) throw new CommandRejected('not_found', `Édition ${editionId} introuvable.`);
  checkVersion(edition.version, version);
  if (!edition.matchIds.includes(matchId)) {
    throw new CommandRejected('not_found', `Match ${matchId} introuvable dans cette édition.`);
  }
  return edition;
}

/**
 * Retire son titre au MVP de soirée si le changement lui a ôté son dernier
 * match de l'édition (ADR 0049). `before` est l'édition d'avant le changement.
 * Dit si le titre a été retiré.
 */
export async function removeAbsentEventMvp(
  { editions }: Repositories,
  organizationId: string,
  editionId: string,
  before: EditionState,
): Promise<boolean> {
  const { eventMvpPlayerId } = before;
  if (eventMvpPlayerId === null || !before.playerIds.includes(eventMvpPlayerId)) return false;
  const after = await editions.find(organizationId, editionId);
  if (after?.playerIds.includes(eventMvpPlayerId)) return false;
  await editions.removeEventMvp(organizationId, editionId);
  return true;
}
