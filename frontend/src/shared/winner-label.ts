import {
  editionWinner,
  isExternal,
  type EditionType,
  type MatchFact,
} from '@arrakis/backend/domain';

/** Ce qu'il faut savoir d'une édition pour nommer son vainqueur. */
export interface WinnerFacts {
  readonly type: EditionType;
  /** Pour un événement externe : la victoire déclarée par l'admin. */
  readonly arrakisWon: boolean | null;
  /** Les manches publiées de la finale : le domaine en déduit le vainqueur. */
  readonly finalGames: readonly Pick<MatchFact, 'matchNumber' | 'winnerTeam' | 'isFinal'>[];
}

/**
 * Le nom à afficher comme vainqueur, ou null. La règle est celle du domaine
 * (`editionWinner`) ; un événement externe, sans match, affiche le nom de la
 * communauté si l'admin l'a déclaré gagné.
 */
export function winnerLabel(edition: WinnerFacts, community: string): string | null {
  if (isExternal(edition.type)) return edition.arrakisWon === true ? community : null;
  return editionWinner(edition.finalGames);
}
