import type { Facts, MatchFact, PerformanceFact } from '../facts.ts';
import { editionWinner } from '../edition/final.ts';
import { mostFrequent } from '../most-frequent.ts';
import type { Role } from '../performance.ts';
import { tierOf, type Tier } from '../rating/tier.ts';
import type { RatingRules } from '../rating/rules.ts';
import { chronological, editionsInOrder } from './played.ts';
import { projectSeasonRatings } from './season-ratings.ts';

/** Les brouillons d'une édition : ce qu'une publication rendrait public (ADR 0012). */
export interface Drafts {
  readonly editionId: string;
  readonly matches: readonly MatchFact[];
  readonly performances: readonly PerformanceFact[];
}

/** Ce qu'une publication changera pour un joueur des brouillons, dans la saison de l'édition. */
export interface PreviewRow {
  readonly playerId: string;
  /** Le rôle et l'équipe qu'il a le plus souvent dans les brouillons. */
  readonly role: Role;
  readonly team: string;
  /** Note de saison avant la publication ; null s'il n'en a pas encore. */
  readonly ratingBefore: number | null;
  /** Note de saison après la publication ; null si l'édition ne donne aucune note de saison. */
  readonly ratingAfter: number | null;
  readonly tierBefore: Tier | null;
  readonly tierAfter: Tier | null;
}

/** Aperçu (glossaire) : ce que publier les brouillons d'une édition changera. */
export interface PublicationPreview {
  readonly editionId: string;
  /** Le vainqueur de l'édition une fois publiée ; null tant qu'elle n'a pas de finale. */
  readonly winnerTeam: string | null;
  /** Le MVP de soirée ; null s'il n'est pas désigné. */
  readonly eventMvpPlayerId: string | null;
  /** Un joueur par joueur des brouillons, triés par identifiant. Vide sans brouillon. */
  readonly players: readonly PreviewRow[];
}

/**
 * L'aperçu d'une publication : la différence entre les projections des faits
 * publiés et celles des mêmes faits avec les brouillons de l'édition. C'est la
 * seule projection qui compte les brouillons (ADR 0012).
 *
 * Les joueurs touchés sont ceux des brouillons : la note de saison d'un joueur
 * ne dépend que de ses propres matchs. Si une note venait à dépendre de ceux
 * des autres, cette liste serait à revoir.
 */
export function previewPublication(
  published: Facts,
  drafts: Drafts,
  rules: RatingRules,
): PublicationPreview {
  const edition = published.editions.find((e) => e.id === drafts.editionId);
  if (!edition) throw new Error(`Édition ${drafts.editionId} inconnue.`);

  const outcome = {
    editionId: edition.id,
    winnerTeam: editionWinner(
      [...published.matches, ...drafts.matches].filter((m) => m.editionId === edition.id),
    ),
    eventMvpPlayerId: edition.eventMvpPlayerId ?? null,
  };
  const playerIds = [...new Set(drafts.performances.map((p) => p.playerId))].sort();
  if (playerIds.length === 0) return { ...outcome, players: [] };

  const before = seasonRatings(published, rules, edition.seasonId, playerIds);
  const after = seasonRatings(
    {
      ...published,
      matches: [...published.matches, ...drafts.matches],
      performances: [...published.performances, ...drafts.performances],
    },
    rules,
    edition.seasonId,
    playerIds,
  );

  return {
    ...outcome,
    players: playerIds.map((playerId) => {
      const ratingBefore = before.get(playerId) ?? null;
      const ratingAfter = after.get(playerId) ?? null;
      const own = drafts.performances.filter((p) => p.playerId === playerId);
      return {
        playerId,
        role: mostFrequent(countOf(own.map((p) => p.role))),
        team: mostFrequent(countOf(own.map((p) => p.team))),
        ratingBefore,
        ratingAfter,
        tierBefore: tierOrNull(ratingBefore),
        tierAfter: tierOrNull(ratingAfter),
      };
    }),
  };
}

/** Combien de fois chaque valeur revient, dans l'ordre où on les rencontre. */
function countOf<K>(values: readonly K[]): ReadonlyMap<K, number> {
  const counts = new Map<K, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

/** Le palier d'une note, ou aucun sans note. */
function tierOrNull(rating: number | null): Tier | null {
  return rating === null ? null : tierOf(rating);
}

/**
 * Les notes de saison de ces joueurs, par identifiant ; aucune hors saison. La
 * note d'un joueur ne dépend que de ses matchs de la saison : on ne lit qu'eux.
 */
function seasonRatings(
  facts: Facts,
  rules: RatingRules,
  seasonId: string | null,
  playerIds: readonly string[],
): ReadonlyMap<string, number> {
  if (seasonId === null) return new Map();
  const players = new Set(playerIds);
  const own: Facts = {
    ...facts,
    editions: facts.editions.filter((e) => e.seasonId === seasonId),
    performances: facts.performances.filter((p) => players.has(p.playerId)),
  };
  return new Map(
    projectSeasonRatings(chronological(own, editionsInOrder(own), rules)).map((r) => [
      r.playerId,
      r.rating.rating,
    ]),
  );
}
