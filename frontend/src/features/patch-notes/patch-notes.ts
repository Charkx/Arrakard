import { normalizeAlias, ratingChange } from '@arrakis/backend/domain';
import { byImpact, type PlayerShift } from '../../shared/rating-shifts/rating-shifts.ts';

/** Une note de patch (glossaire), telle que la page la montre. */
export interface PublishedPatchNote {
  readonly patchNoteId: string;
  readonly formulaNumber: number;
  readonly publishedAt: string;
  readonly title: string;
  readonly reason: string;
  readonly changeBefore: string;
  readonly changeAfter: string;
  /** Aucune saison n'était active : il n'y avait pas de note à recalculer (ADR 0060). */
  readonly betweenSeasons: boolean;
  readonly shifts: readonly PlayerShift[];
}

/** Combien de joueurs la page montre d'abord, comme la maquette. */
const MOST_AFFECTED_COUNT = 5;

/** Les plus touchés : jamais un joueur dont la note ne change pas. */
export const mostAffected = (shifts: readonly PlayerShift[]): readonly PlayerShift[] =>
  byImpact(shifts.filter((shift) => ratingChange(shift) !== 0)).slice(0, MOST_AFFECTED_COUNT);

/** Les joueurs dont le pseudo contient ce texte, accents et majuscules ignorés. */
export function findPlayers(
  shifts: readonly PlayerShift[],
  search: string,
): readonly PlayerShift[] {
  const wanted = normalizeAlias(search);
  return byImpact(shifts.filter(({ nickname }) => normalizeAlias(nickname).includes(wanted)));
}
