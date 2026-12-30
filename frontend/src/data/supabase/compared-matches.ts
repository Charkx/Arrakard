import type { PostgrestClient } from '@supabase/postgrest-js';
import type { ComparedMatch } from '../../features/compare/compare.ts';
import { allRows } from './common/api.ts';
import type { MatchViewRow } from './common/editions.ts';

const COLUMNS =
  'match_id, edition_id, match_number, is_final, winner_team, side, player_id, role, result';

type ComparedMatchRow = Pick<
  MatchViewRow,
  | 'match_id'
  | 'match_number'
  | 'is_final'
  | 'winner_team'
  | 'side'
  | 'player_id'
  | 'role'
  | 'result'
> & { readonly edition_id: string };

/**
 * Les lignes de deux joueurs, et la première de chaque match de leurs éditions : une finale peut se
 * jouer sans eux (ADR 0081). Les identifiants viennent de pages déjà limitées à l'organisation.
 */
export async function loadComparedMatches(
  client: PostgrestClient,
  editionIds: readonly string[],
  playerIds: readonly [string, string],
): Promise<readonly ComparedMatch[]> {
  if (editionIds.length === 0) return [];
  const rows = await allRows((from, to) =>
    client
      .from('edition_matches_view')
      .select(COLUMNS)
      .in('edition_id', editionIds)
      .or(`line.eq.0,player_id.in.(${playerIds.join(',')})`)
      .order('match_id')
      .order('line')
      .order('side')
      .range(from, to)
      .overrideTypes<ComparedMatchRow[], { merge: false }>(),
  );
  return rows.map((row) => ({
    matchId: row.match_id,
    editionId: row.edition_id,
    matchNumber: row.match_number,
    isFinal: row.is_final,
    winnerTeam: row.winner_team,
    side: row.side,
    playerId: row.player_id,
    role: row.role,
    result: row.result,
  }));
}
