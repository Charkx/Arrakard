import { changesTier, ratingChange, type RatingRulesName } from '@arrakis/backend/domain';
import type { PlayerShift } from '../../shared/rating-shifts/rating-shifts.ts';

/** La simulation (glossaire) d'une formule, calculée par le serveur, avec les pseudos. */
export interface NamedSimulation {
  /** La formule en vigueur quand le serveur a répondu. */
  readonly previousRules: RatingRulesName;
  /** Aucune saison n'est ouverte : il n'y a pas de note à comparer (ADR 0060). */
  readonly betweenSeasons: boolean;
  readonly shifts: readonly PlayerShift[];
  /** Les joueurs touchés sans page publique (archivés) : la liste ne les nomme pas. */
  readonly unlisted: number;
}

/** Ce que l'admin écrit dans une note de patch. */
export interface PatchNoteText {
  readonly title: string;
  readonly reason: string;
  readonly changeBefore: string;
  readonly changeAfter: string;
}

/** Combien de joueurs une formule fait monter, baisser, changer de palier, perdre ou recevoir une note. */
export const shiftCounts = (shifts: readonly PlayerShift[]) => ({
  up: shifts.filter((shift) => (ratingChange(shift) ?? 0) > 0).length,
  down: shifts.filter((shift) => (ratingChange(shift) ?? 0) < 0).length,
  tierChanges: shifts.filter(changesTier).length,
  unrated: shifts.filter(({ ratingAfter }) => ratingAfter === null).length,
  newlyRated: shifts.filter(({ ratingBefore }) => ratingBefore === null).length,
});
