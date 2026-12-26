import type { LeaderboardPlayer, RecentForm, Tier } from '@arrakis/backend/domain';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { ratingDelta } from '../../shared/rating-delta.ts';

/**
 * Un joueur du classement, tel que la base le donne (vue `leaderboard_view`).
 * Le navigateur ne recalcule aucune note : il les range et les affiche.
 */
export interface LeaderboardEntry extends LeaderboardPlayer {
  readonly teamTag: string | null;
  readonly tier: Tier;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly recentForm: RecentForm;
  readonly editionsPlayed: number;
}

export interface LeaderboardData {
  /** Nom de la saison en cours ; null s'il n'y en a pas. */
  readonly seasonName: string | null;
  readonly entries: readonly LeaderboardEntry[];
  /** Les équipes permanentes ; aucune si leur lecture a échoué. */
  readonly teamColors: readonly TeamWithColor[];
}

/** Les trois joueurs dont la note a le plus monté ; à égalité, l'ordre reçu (celui du classement). */
export function biggestGains(ranked: readonly LeaderboardEntry[]): readonly LeaderboardEntry[] {
  return ranked
    .filter((entry) => ratingDelta(entry) > 0)
    .sort((a, b) => ratingDelta(b) - ratingDelta(a))
    .slice(0, 3);
}
