import type { Division, RecentForm, Role, Tier } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { LeaderboardEntry } from '../../../features/leaderboard/leaderboard.ts';

/** Une ligne de la vue `leaderboard_view` (migration 20261113000000_leaderboard.sql). */
export interface LeaderboardViewRow {
  readonly player_id: string;
  readonly nickname: string;
  readonly archived: boolean;
  readonly dominant_role: Role;
  readonly team_tag: string | null;
  readonly divisions: readonly Division[];
  readonly rating: number;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly tier: Tier;
  readonly games: number;
  readonly winrate: number;
  readonly kda: number | string;
  readonly recent_form: RecentForm;
  readonly previous_rating: number | null;
  readonly editions_played: number;
}

/** Les joueurs d'une saison, avec leur note. */
export async function loadEntries(
  client: PostgrestClient,
  seasonId: string,
): Promise<readonly LeaderboardEntry[]> {
  const rows = await client
    .from('leaderboard_view')
    .select('*')
    .eq('season_id', seasonId)
    .overrideTypes<LeaderboardViewRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  return rows.data.map(toEntry);
}

/** Les cartes d'une saison. Un joueur archivé n'a plus de carte publique (glossaire). */
export const loadSeasonCards = async (client: PostgrestClient, seasonId: string) =>
  (await loadEntries(client, seasonId)).filter((entry) => !entry.archived);

export function toEntry(row: LeaderboardViewRow): LeaderboardEntry {
  return {
    playerId: row.player_id,
    nickname: row.nickname,
    archived: row.archived,
    role: row.dominant_role,
    teamTag: row.team_tag,
    divisions: row.divisions,
    rating: row.rating,
    impact: row.impact,
    consistency: row.consistency,
    clutch: row.clutch,
    tier: row.tier,
    games: row.games,
    winrate: row.winrate,
    // Postgres renvoie les nombres décimaux sous forme de texte.
    kda: Number(row.kda),
    recentForm: row.recent_form,
    editionsPlayed: row.editions_played,
    ...(row.previous_rating !== null && { previousRating: row.previous_rating }),
  };
}
