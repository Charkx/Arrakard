import { rankLeaderboard, type LeaderboardOptions, type LeaderboardPlayer } from './leaderboard.ts';

/** Position au classement (glossaire) : où un joueur classé se situe parmi les autres. */
export interface LeaderboardPosition {
  readonly rank: number;
  /** Combien de joueurs sont classés. */
  readonly rankedCount: number;
  /** Le joueur juste au-dessus ; `null` pour le premier. */
  readonly aboveId: string | null;
  /** Le joueur juste en dessous ; `null` pour le dernier. */
  readonly belowId: string | null;
}

/**
 * La position d'un joueur au classement de la saison, par note : mêmes rangs et
 * même minimum de parties que `rankLeaderboard`. `null` s'il n'est pas classé.
 */
export function leaderboardPosition(
  players: readonly LeaderboardPlayer[],
  playerId: string,
  options: Pick<LeaderboardOptions, 'withArchived'> = {},
): LeaderboardPosition | null {
  const rows = rankLeaderboard(players, options);
  const index = rows.findIndex((row) => row.playerId === playerId);
  const row = rows[index];
  if (!row) return null;

  return {
    rank: row.rank,
    rankedCount: rows.length,
    aboveId: rows[index - 1]?.playerId ?? null,
    belowId: rows[index + 1]?.playerId ?? null,
  };
}

/**
 * Sa position dans une saison. Le classement d'une saison close garde les joueurs archivés : ne plus
 * jouer n'efface pas ce qu'on y a gagné (ADR 0081).
 */
export const seasonPosition = (
  players: readonly LeaderboardPlayer[],
  playerId: string,
  { isClosed }: { readonly isClosed: boolean },
): LeaderboardPosition | null => leaderboardPosition(players, playerId, { withArchived: isClosed });
