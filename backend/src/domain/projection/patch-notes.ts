import type { Facts } from '../facts.ts';
import type { Role } from '../performance.ts';
import { latestRules, patchNotesInOrder } from '../rating/in-force.ts';
import { RATING_RULES, type RatingRules } from '../rating/rules.ts';
import type { Tier } from '../rating/tier.ts';
import { chronological, compareStrings, editionsInOrder } from './played.ts';
import { projectSeasonRatings, type SeasonRating } from './season-ratings.ts';

/** L'avant/après (glossaire) d'un joueur : sa note de saison avec deux formules. */
export interface RatingShift {
  readonly playerId: string;
  readonly dominantRole: Role;
  /** Null si la formule d'avant ne le notait pas. */
  readonly ratingBefore: number | null;
  /** Null si la formule d'après ne le note plus : aucun de ses matchs n'y compte. */
  readonly ratingAfter: number | null;
  readonly tierBefore: Tier | null;
  readonly tierAfter: Tier | null;
}

export interface PatchNoteShift extends RatingShift {
  readonly patchNoteId: string;
}

/**
 * Compare deux formules sur les mêmes matchs, ceux de cette saison : une ligne par
 * joueur que l'une des deux note au moins, triées par identifiant.
 */
export function compareRules(
  facts: Facts,
  seasonId: string,
  before: RatingRules,
  after: RatingRules,
): RatingShift[] {
  const editions = editionsInOrder(facts).filter((e) => e.seasonId === seasonId);
  const ratingsWith = (rules: RatingRules): ReadonlyMap<string, SeasonRating> =>
    new Map(
      projectSeasonRatings(chronological(facts, editions, rules)).map((r) => [r.playerId, r]),
    );
  const ratedBefore = ratingsWith(before);
  const ratedAfter = ratingsWith(after);

  return [...new Map([...ratedBefore, ...ratedAfter])]
    .sort(([a], [b]) => compareStrings(a, b))
    .map(([playerId, { dominantRole }]) => {
      const old = ratedBefore.get(playerId)?.rating;
      const current = ratedAfter.get(playerId)?.rating;
      return {
        playerId,
        dominantRole,
        ratingBefore: old?.rating ?? null,
        ratingAfter: current?.rating ?? null,
        tierBefore: old?.tier ?? null,
        tierAfter: current?.tier ?? null,
      };
    });
}

/**
 * L'avant/après de chaque note de patch, de la plus ancienne à la plus récente
 * (ADR 0060) : la formule d'avant et la sienne, dans la saison alors active. Les matchs
 * publiés depuis n'y comptent pas ; ceux sans publication, si, comme dans un récap.
 */
export function projectPatchNoteShifts(facts: Facts, originRules: RatingRules): PatchNoteShift[] {
  const inOrder = patchNotesInOrder(facts.patchNotes);

  return inOrder.flatMap(({ id, publishedAt, rules, seasonId }, rank) => {
    if (seasonId === null) return [];
    const publishedSince = new Set(
      facts.publications.filter((p) => p.publishedAt > publishedAt).flatMap((p) => p.matchIds),
    );
    const publicThen: Facts = {
      ...facts,
      matches: facts.matches.filter((m) => !publishedSince.has(m.id)),
    };
    const previous = latestRules(inOrder.slice(0, rank), originRules);
    return compareRules(publicThen, seasonId, previous, RATING_RULES[rules]).map((shift) => ({
      patchNoteId: id,
      ...shift,
    }));
  });
}
