import { compareStrings } from '../projection/played.ts';
import { computeTotals, type ResultLine, type Totals } from '../stats/stats.ts';

/** Les totaux d'un joueur dans une édition. */
export interface PlayerTotals extends Totals {
  readonly playerId: string;
}

/**
 * Les `count` meilleurs KDA d'une édition, sur toutes les parties de chacun. À égalité, celui qui
 * a le plus joué passe devant.
 */
export function bestKdas(
  performances: readonly (ResultLine & { readonly playerId: string })[],
  count: number,
): PlayerTotals[] {
  return [...Map.groupBy(performances, ({ playerId }) => playerId)]
    .map(([playerId, own]) => ({ playerId, ...computeTotals(own) }))
    .sort((a, b) => b.kda - a.kda || b.games - a.games || compareStrings(a.playerId, b.playerId))
    .slice(0, count);
}
