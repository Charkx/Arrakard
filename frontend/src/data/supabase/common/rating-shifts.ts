import type { RatingShift } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { PlayerShift } from '../../../shared/rating-shifts/rating-shifts.ts';
import type { PlayerProfileViewRow } from './players.ts';

type ShiftPlayerRow = Pick<PlayerProfileViewRow, 'player_id' | 'nickname' | 'team_tag'> & {
  readonly archived: boolean;
};

/** L'avant/après avec les pseudos et les équipes ; un joueur masqué n'y est pas. */
export const toPlayerShifts = (
  shifts: readonly RatingShift[],
  players: ReadonlyMap<string, ShiftPlayerRow>,
): PlayerShift[] =>
  shifts.flatMap((shift) => {
    const player = players.get(shift.playerId);
    if (player === undefined) return [];
    return { ...shift, nickname: player.nickname, teamTag: player.team_tag };
  });

/** Le pseudo et l'équipe de chacun ; un joueur archivé est masqué des pages publiques. */
export async function loadShiftPlayers(
  client: PostgrestClient,
  organization: string,
): Promise<ReadonlyMap<string, ShiftPlayerRow>> {
  const rows = await client
    .from('player_profile_view')
    .select('player_id, nickname, archived, team_tag')
    .eq('organization_id', organization)
    .overrideTypes<ShiftPlayerRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  return new Map(rows.data.filter((row) => !row.archived).map((row) => [row.player_id, row]));
}
