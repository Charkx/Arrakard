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
 * ou une suppression. Il perd son titre s'il n'a plus aucun match publié dans
 * l'édition ; sinon, si la publication qui le désignait est vidée, la dernière
 * qui reste le désigne (ADR 0051). `before` est l'édition d'avant le changement.
 * Un MVP de la v1 qui n'y avait déjà aucun match publié reste tel quel. Dit si le
 * titre a été retiré.
 */
export async function settleEventMvp(
  { editions }: Repositories,
  organizationId: string,
  editionId: string,
  before: EditionState,
): Promise<boolean> {
  const { eventMvpPlayerId } = before;
  if (eventMvpPlayerId === null || !before.publishedPlayerIds.includes(eventMvpPlayerId)) {
    return false;
  }
  const after = await editions.find(organizationId, editionId);
  if (!after?.publishedPlayerIds.includes(eventMvpPlayerId)) {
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
