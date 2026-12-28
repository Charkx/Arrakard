import type { Role } from '../performance.ts';
import { explainRating, type RatingBreakdown } from '../rating/breakdown.ts';
import { computeRating, type RatingResult } from '../rating/rating.ts';
import { cardChampions } from '../stats/champions.ts';
import { computePlayerStats, type PlayerStats } from '../stats/stats.ts';
import { compareStrings, type Played } from './played.ts';

/** Note et statistiques d'un joueur sur une saison. */
export interface SeasonRating {
  readonly playerId: string;
  readonly seasonId: string;
  /** Rôle le plus joué sur la saison : celui auquel la note le compare. */
  readonly dominantRole: Role;
  readonly rating: RatingResult;
  /** Explication de note (glossaire) : le détail du calcul de `rating`. */
  readonly breakdown: RatingBreakdown;
  readonly stats: PlayerStats;
  /** Note avant la dernière édition de la saison ; null si le joueur la découvrait. */
  readonly previousRating: number | null;
  /** Les champions que montre sa carte : ceux de toute la saison, même hors de la note. */
  readonly topChampions: readonly string[];
}

/** Les notes de chaque saison, à partir des performances dans leur ordre. */
export function projectSeasonRatings(played: readonly Played[]): SeasonRating[] {
  const bySeason = new Map<string, Played[]>();
  for (const p of played) {
    const { seasonId } = p.edition;
    if (!p.counts || seasonId === null) continue;
    bySeason.set(seasonId, [...(bySeason.get(seasonId) ?? []), p]);
  }

  const inSeason = Map.groupBy(played, (p) => seasonOf(p.fact.playerId, p.edition.seasonId));

  return [...bySeason]
    .sort(([a], [b]) => compareStrings(a, b))
    .flatMap(([seasonId, seasonPlayed]) => {
      const lastEditionId = seasonPlayed.at(-1)?.edition.id;
      return [...Map.groupBy(seasonPlayed, (p) => p.fact.playerId)]
        .sort(([a], [b]) => compareStrings(a, b))
        .flatMap(([playerId, own]) => {
          const performances = own.map((p) => p.performance);
          const before = own
            .filter((p) => p.edition.id !== lastEditionId)
            .map((p) => p.performance);
          const breakdown = explainRating(performances);
          const { result, steps } = breakdown;
          // Sans étape de calcul, le joueur n'a aucune performance : il n'a pas de note de saison.
          if (!steps) return [];
          return {
            playerId,
            seasonId,
            dominantRole: steps.dominantRole,
            rating: result,
            breakdown,
            stats: computePlayerStats(performances),
            previousRating: before.length > 0 ? computeRating(before).rating : null,
            topChampions: cardChampions(
              (inSeason.get(seasonOf(playerId, seasonId)) ?? own).map((p) => p.fact),
            ),
          };
        });
    });
}

/** Ce qui réunit les matchs d'un joueur dans une saison. */
const seasonOf = (playerId: string, seasonId: string | null): string =>
  `${playerId} ${String(seasonId)}`;
