import { compareNames, ratingChange, type RatingShift } from '@arrakis/backend/domain';

/** L'avant/après (glossaire) d'un joueur, avec son pseudo et son équipe d'aujourd'hui. */
export interface PlayerShift extends RatingShift {
  readonly nickname: string;
  readonly teamTag: string | null;
}

/** Une note qui apparaît ou disparaît touche plus qu'un écart ; une note inchangée vient à la fin. */
function groupOf(shift: PlayerShift): number {
  const gap = ratingChange(shift);
  if (gap === null) return 0;
  return gap === 0 ? 2 : 1;
}

const ratingOf = ({ ratingBefore, ratingAfter }: PlayerShift): number =>
  ratingAfter ?? ratingBefore ?? 0;

/** Du joueur le plus touché au moins touché ; à égalité, la meilleure note, puis le pseudo. */
export function byImpact(shifts: readonly PlayerShift[]): readonly PlayerShift[] {
  return shifts.toSorted(
    (a, b) =>
      groupOf(a) - groupOf(b) ||
      Math.abs(ratingChange(b) ?? 0) - Math.abs(ratingChange(a) ?? 0) ||
      ratingOf(b) - ratingOf(a) ||
      compareNames(a.nickname, b.nickname),
  );
}
