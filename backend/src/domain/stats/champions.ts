import { compareStrings } from '../projection/played.ts';
import { computeTotals, type ResultLine, type Totals } from './stats.ts';

/** Ce qu'un joueur a fait avec un champion, sur les performances fournies. */
export interface ChampionTotals extends Totals {
  readonly champion: string;
}

/** Les champions d'un joueur, du plus joué au moins joué, puis par ordre alphabétique. */
export function mostPlayedChampions(
  performances: readonly (ResultLine & { readonly champion: string })[],
): ChampionTotals[] {
  return [...Map.groupBy(performances, (p) => p.champion)]
    .map(([champion, own]) => ({ champion, ...computeTotals(own) }))
    .sort((a, b) => b.games - a.games || compareStrings(a.champion, b.champion));
}
