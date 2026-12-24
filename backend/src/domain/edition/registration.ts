import type { EditionType } from '../facts.ts';
import { ROLES } from '../performance.ts';
import { editionStatus, type EditionStatusFacts } from './status.ts';

/** Ce qu'un joueur veut jouer en s'inscrivant : un rôle, ou `FILL`, « peu importe ». */
export const DESIRED_ROLES = [...ROLES, 'FILL'] as const;

export type DesiredRole = (typeof DESIRED_ROLES)[number];

/** Les faits d'une édition dont dépend l'ouverture de ses inscriptions. */
export interface RegistrationFacts extends EditionStatusFacts {
  readonly seasonClosed: boolean;
}

/** Les types d'édition où l'on s'inscrit. Pour en ouvrir un autre, l'ajouter ici suffit. */
const OPEN_TYPES: readonly EditionType[] = ['inhouse'];

/** Peut-on s'inscrire, changer de rôle ou se désinscrire, au jour `today` (AAAA-MM-JJ) ? */
export function registrationsOpen(edition: RegistrationFacts, today: string): boolean {
  return (
    OPEN_TYPES.includes(edition.type) &&
    !edition.seasonClosed &&
    editionStatus(edition, today) === 'upcoming'
  );
}

/** L'édition a-t-elle atteint sa capacité ? Sans capacité, elle n'est jamais pleine. */
export const isEditionFull = (registered: number, capacity: number | null): boolean =>
  capacity !== null && registered >= capacity;
