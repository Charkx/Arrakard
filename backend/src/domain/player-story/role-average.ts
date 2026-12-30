import { LEADERBOARD_MIN_GAMES } from '../leaderboard/leaderboard.ts';
import type { Role } from '../performance.ts';
import { totalsFrom, type Totals } from '../stats/stats.ts';

/** Un joueur noté dans une saison. */
export interface RatedPlayer extends Pick<
  Totals,
  'games' | 'wins' | 'kills' | 'deaths' | 'assists'
> {
  readonly playerId: string;
  /** Son rôle dominant de la saison. */
  readonly role: Role;
  readonly archived: boolean;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
}

/** La moyenne d'un rôle (glossaire). */
export interface RoleAverage extends Pick<RatedPlayer, 'impact' | 'consistency' | 'clutch'> {
  readonly kda: number;
  readonly winrate: number;
}

/**
 * Ce que valent les joueurs classés d'un rôle dans une saison. Null s'il y en a moins de deux : un
 * joueur seul à son rôle se comparerait à lui-même.
 */
export function roleAverage(season: readonly RatedPlayer[], role: Role): RoleAverage | null {
  const ranked = season.filter(
    (p) => p.role === role && !p.archived && p.games >= LEADERBOARD_MIN_GAMES,
  );
  if (ranked.length < 2) return null;
  const sum = (valueOf: (player: RatedPlayer) => number) =>
    ranked.reduce((total, player) => total + valueOf(player), 0);
  const mean = (valueOf: (player: RatedPlayer) => number) =>
    Math.round(sum(valueOf) / ranked.length);
  const { kda, winrate } = totalsFrom({
    games: sum((p) => p.games),
    wins: sum((p) => p.wins),
    kills: sum((p) => p.kills),
    deaths: sum((p) => p.deaths),
    assists: sum((p) => p.assists),
  });
  return {
    impact: mean((p) => p.impact),
    consistency: mean((p) => p.consistency),
    clutch: mean((p) => p.clutch),
    kda,
    winrate,
  };
}
