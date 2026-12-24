import { lastDesignatingPublication, publicationToDesignate } from '../domain/index.ts';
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
  /** Le MVP de soirée n'a plus aucun match publié dans l'édition : il a perdu son titre. */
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
 * Remet le MVP de soirée d'accord avec les matchs restants, après une correction
 * ou une suppression (ADR 0052). Il perd son titre si ce changement lui retire son
 * dernier match publié, ou son dernier match tout court ; sinon, si la publication
 * qui le désignait est vidée, la dernière qui reste le désigne. `before` est
 * l'édition d'avant le changement. Un MVP de la v1 qui n'y jouait déjà pas garde
 * donc son titre. Dit si le titre a été retiré.
 */
export async function settleEventMvp(
  { editions }: Repositories,
  organizationId: string,
  editionId: string,
  before: EditionState,
): Promise<boolean> {
  const { eventMvpPlayerId } = before;
  const after = await editions.find(organizationId, editionId);
  if (eventMvpPlayerId === null || !after) return false;

  const leaves = (playersBefore: readonly string[], playersAfter: readonly string[]) =>
    playersBefore.includes(eventMvpPlayerId) && !playersAfter.includes(eventMvpPlayerId);
  if (
    leaves(before.publishedPlayerIds, after.publishedPlayerIds) ||
    leaves(before.playerIds, after.playerIds)
  ) {
    await editions.setEventMvp(organizationId, editionId, null);
    return true;
  }

  const current = lastDesignatingPublication(after.publications);
  const publicationId = publicationToDesignate(after.publications, after.matchIds);
  if (current !== null && current !== publicationId) {
    const eventMvp = { playerId: eventMvpPlayerId, publicationId };
    await editions.setEventMvp(organizationId, editionId, eventMvp);
  }
  return false;
}
