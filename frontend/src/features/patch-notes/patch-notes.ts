import { compareNames, normalizeAlias, type Role, type Tier } from '@arrakis/backend/domain';

/** L'avant/après (glossaire) d'un joueur, avec son pseudo et son équipe d'aujourd'hui. */
export interface PlayerShift {
  readonly playerId: string;
  readonly nickname: string;
  readonly teamTag: string | null;
  readonly role: Role;
  /** Null si la formule d'avant ne le notait pas ; de même après. */
  readonly ratingBefore: number | null;
  readonly ratingAfter: number | null;
  readonly tierBefore: Tier | null;
  readonly tierAfter: Tier | null;
}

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

/** L'écart entre les deux notes ; null si l'une des deux formules ne note pas le joueur. */
export const gapOf = ({ ratingBefore, ratingAfter }: PlayerShift): number | null =>
  ratingBefore === null || ratingAfter === null ? null : ratingAfter - ratingBefore;

/** Une note qui apparaît ou disparaît touche plus qu'un écart ; une note inchangée vient à la fin. */
function groupOf(shift: PlayerShift): number {
  const gap = gapOf(shift);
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
      Math.abs(gapOf(b) ?? 0) - Math.abs(gapOf(a) ?? 0) ||
      ratingOf(b) - ratingOf(a) ||
      compareNames(a.nickname, b.nickname),
  );
}

/** Les plus touchés : jamais un joueur dont la note ne change pas. */
export const mostAffected = (shifts: readonly PlayerShift[]): readonly PlayerShift[] =>
  byImpact(shifts.filter((shift) => gapOf(shift) !== 0)).slice(0, MOST_AFFECTED_COUNT);

/** Les joueurs dont le pseudo contient ce texte, accents et majuscules ignorés. */
export function findPlayers(
  shifts: readonly PlayerShift[],
  search: string,
): readonly PlayerShift[] {
  const wanted = normalizeAlias(search);
  return byImpact(shifts.filter(({ nickname }) => normalizeAlias(nickname).includes(wanted)));
}
