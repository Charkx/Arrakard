import type { EditionType } from '../facts.ts';
import { ROLES } from '../performance.ts';
import { awaitsResults, editionStatus, type EditionStatusFacts } from './status.ts';

/** Ce qu'un joueur veut jouer en s'inscrivant : un rôle, ou `FILL`, « peu importe ». */
export const DESIRED_ROLES = [...ROLES, 'FILL'] as const;

export type DesiredRole = (typeof DESIRED_ROLES)[number];

/** Les faits d'une édition dont dépendent ses inscriptions. */
export interface RegistrationFacts extends EditionStatusFacts {
  readonly seasonClosed: boolean;
}

/** Les types d'édition où l'on s'inscrit. Pour en ouvrir un autre, l'ajouter ici suffit. */
const OPEN_TYPES: readonly EditionType[] = ['inhouse'];

/**
 * Montre-t-on les inscrits, au jour `today` (AAAA-MM-JJ) ? Oui jusqu'aux premiers
 * résultats publiés, le jour de la soirée compris : on y voit qui est attendu.
 * Pendant tout ce temps, un admin peut retirer un inscrit.
 */
export function registrationsListed(edition: RegistrationFacts, today: string): boolean {
  return (
    OPEN_TYPES.includes(edition.type) && !edition.seasonClosed && awaitsResults(edition, today)
  );
}

/** Peut-on s'inscrire, changer de rôle ou se désinscrire ? Seulement avant le jour de la soirée. */
export function registrationsOpen(edition: RegistrationFacts, today: string): boolean {
  return registrationsListed(edition, today) && editionStatus(edition, today) === 'upcoming';
}

/** L'édition a-t-elle atteint sa capacité ? Sans capacité, elle n'est jamais pleine. */
export const isEditionFull = (registered: number, capacity: number | null): boolean =>
  capacity !== null && registered >= capacity;
