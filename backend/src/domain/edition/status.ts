import type { EditionType } from '../facts.ts';
import type { Division } from '../leaderboard/leaderboard.ts';

/** À venir, en cours ou terminée : jamais saisi, toujours déduit des faits (ADR 0013). */
export type EditionStatus = 'upcoming' | 'ongoing' | 'completed';

/** Les faits d'une édition dont son statut dépend. */
export interface EditionStatusFacts {
  readonly type: EditionType;
  /** Date ISO (AAAA-MM-JJ). */
  readonly date: string;
  /** Date de la clôture par un admin, ou null. */
  readonly closedAt: string | null;
  /** Sa saison est clôturée : elle ne reçoit plus de match (ADR 0032). Faux hors saison. */
  readonly seasonClosed: boolean;
  /** Au moins un match publié. */
  readonly hasPublishedResults: boolean;
  /** Son match final (`isFinal`) est publié. */
  readonly hasPublishedFinal: boolean;
}

/** Les faits de l'édition elle-même, sans celui de sa saison. */
export type OwnStatusFacts = Omit<EditionStatusFacts, 'seasonClosed'>;

/** Un événement externe n'a pas de match enregistré, seulement des participants (glossaire). */
export const isExternal = (type: EditionType): boolean =>
  type === 'external_event' || type === 'external_lan';

/** La division que joue une ligue ; null pour une autre édition. */
export function leagueDivision(type: EditionType): Division | null {
  if (type === 'league_div1') return 'div1';
  return type === 'league_div2' ? 'div2' : null;
}

/** Une ligue (glossaire) : la seule compétition jouée en journées, en deux divisions. */
export const isLeague = (type: EditionType): boolean => leagueDivision(type) !== null;

/**
 * Les équipes d'une édition sont-elles des rosters (glossaire) ? Oui pour une
 * ligue ou un tournoi ; non pour une In House ou une LAN, où elles se forment
 * le soir même.
 */
export const teamsAreRosters = (type: EditionType): boolean =>
  isLeague(type) || type === 'tournament';

/** Le statut d'une édition au jour `today` (AAAA-MM-JJ), selon les ADR 0013 et 0069. */
export function editionStatus(edition: EditionStatusFacts, today: string): EditionStatus {
  const isPast = edition.date < today;
  if (
    edition.closedAt !== null ||
    edition.seasonClosed ||
    edition.hasPublishedFinal ||
    (edition.type === 'inhouse' && edition.hasPublishedResults && isPast) ||
    (isExternal(edition.type) && isPast)
  ) {
    return 'completed';
  }
  if (edition.date > today && !edition.hasPublishedResults) return 'upcoming';
  return 'ongoing';
}

/** L'édition attend-elle encore ses premiers résultats, au jour `today` (AAAA-MM-JJ) ? */
export const awaitsResults = (edition: EditionStatusFacts, today: string): boolean =>
  !edition.hasPublishedResults && editionStatus(edition, today) !== 'completed';
