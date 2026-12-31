import type { Performance } from '../performance.ts';

export type RecentForm = 'up' | 'stable' | 'down';

/** Le résultat et le K/D/A d'une performance. */
export type ResultLine = Pick<Performance, 'result' | 'kills' | 'deaths' | 'assists'>;

/** Ce dont les statistiques affichées ont besoin d'une performance. */
export type StatPerformance = ResultLine & Pick<Performance, 'gold' | 'gpm'>;

/** Des totaux, et ce qui s'en déduit (jamais pondérés). */
export interface Totals {
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  /** Pourcentage entier (0–100). */
  readonly winrate: number;
  /** (kills + assists) / max(deaths, 1) sur les totaux, arrondi au centième. */
  readonly kda: number;
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
}

/** Statistiques brutes affichées sur la carte et le profil (jamais pondérées). */
export interface PlayerStats extends Totals {
  readonly avgGold: number;
  readonly avgGpm: number;
  readonly recentForm: RecentForm;
}

const RECENT_FORM_WINDOW = 3;

/** Les totaux de ces performances, dans n'importe quel ordre. */
export function computeTotals(performances: readonly ResultLine[]): Totals {
  return totalsFrom({
    games: performances.length,
    wins: count(performances, (p) => p.result === 'win'),
    kills: sum(performances, (p) => p.kills),
    deaths: sum(performances, (p) => p.deaths),
    assists: sum(performances, (p) => p.assists),
  });
}

/** Ce qui se déduit de sommes déjà faites : défaites, winrate et KDA. */
export function totalsFrom({
  games,
  wins,
  kills,
  deaths,
  assists,
}: Pick<Totals, 'games' | 'wins' | 'kills' | 'deaths' | 'assists'>): Totals {
  return {
    games,
    wins,
    losses: games - wins,
    winrate: games === 0 ? 0 : Math.round((wins / games) * 100),
    kda: games === 0 ? 0 : Math.round(exactKda({ kills, deaths, assists }) * 100) / 100,
    kills,
    deaths,
    assists,
  };
}

/** Le KDA de ces totaux, sans arrondi : pour l'arrondir autrement qu'au centième. */
export const exactKda = ({
  kills,
  deaths,
  assists,
}: Pick<Totals, 'kills' | 'deaths' | 'assists'>): number => (kills + assists) / Math.max(deaths, 1);

/** Au dixième, comme un KDA s'affiche. */
export const toTenth = (value: number): number => Math.round(value * 10) / 10;

/**
 * Statistiques affichées d'un joueur. Les performances doivent être fournies
 * dans l'ordre chronologique : la forme récente lit les dernières.
 */
export function computePlayerStats(performances: readonly StatPerformance[]): PlayerStats {
  const totals = computeTotals(performances);
  const { games } = totals;

  return {
    ...totals,
    avgGold: games === 0 ? 0 : Math.round(sum(performances, (p) => p.gold) / games),
    avgGpm: games === 0 ? 0 : Math.round(sum(performances, (p) => p.gpm) / games),
    recentForm: recentFormOf(performances),
  };
}

/** 2 ou 3 victoires sur les 3 dernières → up ; aucune → down ; sinon stable. */
function recentFormOf(performances: readonly StatPerformance[]): RecentForm {
  if (performances.length === 0) return 'stable';
  const recentWins = count(performances.slice(-RECENT_FORM_WINDOW), (p) => p.result === 'win');
  if (recentWins >= 2) return 'up';
  if (recentWins === 0) return 'down';
  return 'stable';
}

function count<T>(items: readonly T[], predicate: (item: T) => boolean): number {
  return items.filter(predicate).length;
}

function sum<T>(items: readonly T[], value: (item: T) => number): number {
  return items.reduce((total, item) => total + value(item), 0);
}
