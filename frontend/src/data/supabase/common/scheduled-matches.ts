import type { PostgrestClient } from '@supabase/postgrest-js';
import type { ScheduledMatch } from '../../../shared/scheduled-matches.ts';

/** Une ligne de la vue `scheduled_matches_view` (migration 20261226100000_scheduled_matches.sql). */
export interface ScheduledMatchRow {
  readonly scheduled_match_id: string;
  readonly edition_id: string;
  readonly matchday: number;
  readonly starts_at: string;
  readonly team_a_id: string;
  readonly team_a_tag: string;
  readonly team_a_name: string;
  readonly team_b_id: string;
  readonly team_b_tag: string;
  readonly team_b_name: string;
  readonly played: boolean;
  /** Absentes tant que la base n'a pas la migration 20261227100000 (ADR 0064) : il reste à jouer. */
  readonly cancelled?: boolean;
  readonly forfeit_team_id?: string | null;
}

export const toScheduledMatch = (row: ScheduledMatchRow): ScheduledMatch => ({
  scheduledMatchId: row.scheduled_match_id,
  editionId: row.edition_id,
  matchday: row.matchday,
  startsAt: new Date(row.starts_at).toISOString(),
  teams: [
    { id: row.team_a_id, tag: row.team_a_tag, name: row.team_a_name },
    { id: row.team_b_id, tag: row.team_b_tag, name: row.team_b_name },
  ],
  ruling: toRuling(row),
});

function toRuling({
  cancelled = false,
  forfeit_team_id: teamId = null,
}: ScheduledMatchRow): ScheduledMatch['ruling'] {
  if (cancelled) return { kind: 'cancelled' };
  return teamId === null ? null : { kind: 'forfeit', teamId };
}

/**
 * Les matchs à venir qu'aucun match publié n'a joués, d'une édition ou de toutes. Aucun si la
 * lecture échoue : ils complètent la page, et le classement de ligue se passe de ses forfaits.
 * C'est aussi ce qui arrive tant que la base en ligne n'a pas la vue (ticket #38).
 */
export async function loadScheduledMatches(
  client: PostgrestClient,
  organization: string,
  editionId?: string,
): Promise<readonly ScheduledMatch[]> {
  const all = client
    .from('scheduled_matches_view')
    .select('*')
    .eq('organization_id', organization)
    .eq('played', false);
  const rows = await (
    editionId === undefined ? all : all.eq('edition_id', editionId)
  ).overrideTypes<ScheduledMatchRow[], { merge: false }>();
  return rows.error ? [] : rows.data.map(toScheduledMatch);
}
