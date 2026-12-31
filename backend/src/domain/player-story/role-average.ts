import { LEADERBOARD_MIN_GAMES } from '../leaderboard/leaderboard.ts';
import type { Role } from '../performance.ts';
import { exactKda, toTenth, totalsFrom, type Totals } from '../stats/stats.ts';

/** Un joueur noté dans une saison. */
export interface RolePeer extends Pick<Totals, 'games' | 'wins' | 'kills' | 'deaths' | 'assists'> {
  readonly playerId: string;
  /** Son rôle dominant de la saison. */
  readonly role: Role;
  readonly archived: boolean;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
}

/** La moyenne d'un rôle (glossaire), ou les mêmes chiffres pour un de ses joueurs. */
export interface RoleAverage extends Pick<RolePeer, 'impact' | 'consistency' | 'clutch'> {
  /** Au dixième, depuis sa valeur exacte (ADR 0085). */
  readonly kda: number;
  readonly winrate: number;
}

/** Un joueur et la moyenne de son rôle, dans une saison. */
export interface RoleComparison {
  readonly role: Role;
  readonly player: RoleAverage;
  readonly average: RoleAverage;
}

/**
 * Ce que valent les joueurs classés d'un rôle dans une saison. Null s'il y en a moins de deux : un
 * joueur seul à son rôle se comparerait à lui-même.
 */
export function roleAverage(season: readonly RolePeer[], role: Role): RoleAverage | null {
  const ranked = season.filter(
    (p) => p.role === role && !p.archived && p.games >= LEADERBOARD_MIN_GAMES,
  );
  return ranked.length < 2 ? null : averageOf(ranked);
}

/** Null si le joueur n'est pas de la saison, ou si son rôle n'y a pas de moyenne. */
export function compareToRole(
  season: readonly RolePeer[],
  playerId: string,
): RoleComparison | null {
  const player = season.find((p) => p.playerId === playerId);
  const average = player ? roleAverage(season, player.role) : null;
  if (!player || !average) return null;
  return { role: player.role, player: averageOf([player]), average };
}

/** Les sous-notes en moyenne ; le KDA et le winrate sur les totaux. */
function averageOf(players: readonly RolePeer[]): RoleAverage {
  const sum = (valueOf: (player: RolePeer) => number) =>
    players.reduce((total, player) => total + valueOf(player), 0);
  const mean = (valueOf: (player: RolePeer) => number) => Math.round(sum(valueOf) / players.length);
  const totals = totalsFrom({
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
    kda: toTenth(exactKda(totals)),
    winrate: totals.winrate,
  };
}
