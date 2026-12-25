import type { Facts, PatchNoteFact } from '../facts.ts';
import { compareStrings } from '../projection/played.ts';
import { RATING_RULES, type RatingRules } from './rules.ts';

/** Les notes de patch, de la plus ancienne à la plus récente. */
export const patchNotesInOrder = (patchNotes: readonly PatchNoteFact[]): PatchNoteFact[] =>
  patchNotes.toSorted(
    (a, b) => compareStrings(a.publishedAt, b.publishedAt) || compareStrings(a.id, b.id),
  );

/** La dernière formule (glossaire) de ces notes de patch, déjà dans l'ordre. */
export function latestRules(
  inOrder: readonly PatchNoteFact[],
  originRules: RatingRules,
): RatingRules {
  const last = inOrder.at(-1);
  return last ? RATING_RULES[last.rules] : originRules;
}

/**
 * La formule en vigueur (glossaire), vue comme une seule formule qui choisit selon la
 * saison de l'édition (ADR 0060). Une saison clôturée garde celle de sa clôture ; tout
 * le reste, éditions hors saison comprises, suit la dernière note de patch.
 */
export function rulesInForce(
  { seasons, patchNotes }: Pick<Facts, 'seasons' | 'patchNotes'>,
  originRules: RatingRules,
): RatingRules {
  const inOrder = patchNotesInOrder(patchNotes);
  const latest = latestRules(inOrder, originRules);
  const atClosing = new Map(
    seasons.flatMap(({ id, closedAt }): [string, RatingRules][] => {
      if (closedAt === undefined) return [];
      const before = inOrder.filter((n) => closedAt !== null && n.publishedAt < closedAt);
      return [[id, latestRules(before, originRules)]];
    }),
  );
  const rulesOf = (seasonId: string | null): RatingRules =>
    (seasonId === null ? undefined : atClosing.get(seasonId)) ?? latest;

  return {
    weightOf: (edition) => rulesOf(edition.seasonId).weightOf(edition),
    countsTowardRating: (edition) => rulesOf(edition.seasonId).countsTowardRating(edition),
  };
}
