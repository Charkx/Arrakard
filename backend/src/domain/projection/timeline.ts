import type { Facts } from '../facts.ts';
import type { Role } from '../performance.ts';
import type { RatingResult } from '../rating/rating.ts';
import { mostPlayedChampions } from '../stats/champions.ts';
import { compareStrings, publicationsInOrder, type Played } from './played.ts';
import { projectSeasonRatings } from './season-ratings.ts';

/** Combien de champions une carte montre. */
const SHOWN_CHAMPIONS = 3;

/**
 * Une étape de la frise (glossaire) : la note de saison d'un joueur après une publication
 * où il a joué, et ce que sa carte montrait alors.
 */
export interface TimelineStep {
  readonly playerId: string;
  readonly publicationId: string;
  readonly seasonId: string;
  /** Null si la publication lui donne sa première note de la saison. */
  readonly ratingBefore: number | null;
  readonly rating: RatingResult;
  readonly dominantRole: Role;
  readonly games: number;
  readonly editionsPlayed: number;
  readonly topChampions: readonly string[];
}

/**
 * La frise de chaque joueur, de la plus ancienne publication à la plus récente. « Avant »
 * compte la même chose que le récap (ADR 0044) : les matchs des publications précédentes,
 * avec leurs corrections, et ceux qui n'ont pas de publication.
 */
export function projectTimeline(
  played: readonly Played[],
  publications: Facts['publications'],
): TimelineStep[] {
  const inOrder = publicationsInOrder(publications);
  const rankOf = new Map(inOrder.flatMap((p, rank) => p.matchIds.map((id) => [id, rank])));
  const rank = ({ match }: Played) => rankOf.get(match.id) ?? -1;
  // La note de saison d'un joueur ne dépend que de ses propres matchs de la saison.
  const bySeasonPlayer = Map.groupBy(
    played.filter((p) => p.counts && p.edition.seasonId !== null),
    (p) => JSON.stringify([p.edition.seasonId, p.fact.playerId]),
  );

  return [...bySeasonPlayer.values()]
    .flatMap((own) =>
      [...new Set(own.map(rank))].flatMap((current) => {
        const publication = inOrder[current];
        const sofar = own.filter((p) => rank(p) <= current);
        const [after] = projectSeasonRatings(sofar);
        if (publication === undefined || after === undefined) return [];
        const [before] = projectSeasonRatings(own.filter((p) => rank(p) < current));
        return {
          current,
          step: {
            playerId: after.playerId,
            publicationId: publication.id,
            seasonId: after.seasonId,
            ratingBefore: before?.rating.rating ?? null,
            rating: after.rating,
            dominantRole: after.dominantRole,
            games: after.stats.games,
            editionsPlayed: new Set(sofar.map((p) => p.edition.id)).size,
            topChampions: mostPlayedChampions(sofar.map((p) => p.fact))
              .slice(0, SHOWN_CHAMPIONS)
              .map(({ champion }) => champion),
          },
        };
      }),
    )
    .sort((a, b) => a.current - b.current || compareStrings(a.step.playerId, b.step.playerId))
    .map(({ step }) => step);
}
