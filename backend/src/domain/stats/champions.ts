import { compareStrings } from '../projection/played.ts';
import { computeTotals, type ResultLine, type Totals } from './stats.ts';

/** Combien de champions une carte montre. */
const SHOWN_CHAMPIONS = 3;

/** Ce qu'un joueur a fait avec un champion, sur les performances fournies. */
export interface ChampionTotals extends Totals {
  readonly champion: string;
}

/** Ce qu'il faut d'une performance pour compter les champions. */
type ChampionLine = ResultLine & { readonly champion: string };

/** Les champions d'un joueur, du plus joué au moins joué, puis par ordre alphabétique. */
export function mostPlayedChampions(performances: readonly ChampionLine[]): ChampionTotals[] {
  return [...Map.groupBy(performances, (p) => p.champion)]
    .map(([champion, own]) => ({ champion, ...computeTotals(own) }))
    .sort((a, b) => b.games - a.games || compareStrings(a.champion, b.champion));
}

/** Ceux que montre la carte d'un joueur, sur les performances fournies : les plus joués. */
export function cardChampions(performances: readonly ChampionLine[]): string[] {
  return mostPlayedChampions(performances)
    .slice(0, SHOWN_CHAMPIONS)
    .map(({ champion }) => champion);
}
