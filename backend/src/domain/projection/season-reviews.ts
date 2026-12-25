import type { Facts } from '../facts.ts';
import { nicknamesOf } from './played.ts';
import type { SeasonRating } from './season-ratings.ts';
import { rankSeason } from './season-rewards.ts';
import type { TimelineStep } from './timeline.ts';

/**
 * Bilan de saison (glossaire) : ce que la carte du joueur ne dit pas déjà de sa saison. Ses
 * règles sont dans l'ADR 0063.
 */
export interface SeasonReview {
  readonly seasonId: string;
  readonly playerId: string;
  /** Sa note après la première étape de sa frise dans la saison ; null sans étape. */
  readonly startRating: number | null;
  /** L'édition qui a le plus fait monter sa note ; null si aucune ne l'a fait. */
  readonly bestEdition: { readonly editionId: string; readonly gain: number } | null;
  /** Son rang parmi les joueurs classés, archivés compris ; null s'il n'est pas classé. */
  readonly position: { readonly rank: number; readonly rankedPlayers: number } | null;
  /** Ses titres de MVP de soirée. */
  readonly eventMvpTitles: number;
}

/** Un bilan par joueur et par saison où il a une note, close ou en cours. */
export function projectSeasonReviews(
  facts: Facts,
  seasonRatings: readonly SeasonRating[],
  timeline: readonly TimelineStep[],
): SeasonReview[] {
  const editionOf = new Map(facts.publications.map((p) => [p.id, p.editionId]));
  const nicknameOf = nicknamesOf(facts);
  const rankedBySeason = new Map(
    [...Map.groupBy(seasonRatings, (r) => r.seasonId)].map(([seasonId, ratings]) => [
      seasonId,
      rankSeason(ratings, nicknameOf).map((r) => r.playerId),
    ]),
  );

  return seasonRatings.map(({ seasonId, playerId }) => {
    const steps = timeline.filter((s) => s.seasonId === seasonId && s.playerId === playerId);
    const ranked = rankedBySeason.get(seasonId) ?? [];
    const index = ranked.indexOf(playerId);
    return {
      seasonId,
      playerId,
      startRating: steps[0]?.rating.rating ?? null,
      bestEdition: bestEdition(steps, editionOf),
      position: index === -1 ? null : { rank: index + 1, rankedPlayers: ranked.length },
      eventMvpTitles: facts.editions.filter(
        (e) => e.seasonId === seasonId && e.eventMvpPlayerId === playerId,
      ).length,
    };
  });
}

/**
 * Le gain d'une édition est la somme de ses étapes : une autre soirée publiée au milieu d'une
 * ligue garde ainsi le sien. La première étape est la note de départ, elle n'en donne aucun :
 * les gains de toutes les éditions vont de la note de départ à la note finale. À égalité, la
 * première publiée.
 */
function bestEdition(
  steps: readonly TimelineStep[],
  editionOf: ReadonlyMap<string, string>,
): SeasonReview['bestEdition'] {
  const gains = new Map<string, number>();
  for (const { publicationId, ratingBefore, rating } of steps.slice(1)) {
    const editionId = editionOf.get(publicationId);
    if (editionId === undefined || ratingBefore === null) continue;
    gains.set(editionId, (gains.get(editionId) ?? 0) + rating.rating - ratingBefore);
  }
  const [best] = [...gains]
    .map(([editionId, gain]) => ({ editionId, gain }))
    .filter(({ gain }) => gain > 0)
    .sort((a, b) => b.gain - a.gain);
  return best ?? null;
}
