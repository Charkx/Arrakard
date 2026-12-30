import type { BestOf, Round } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { TeamPageData } from '../../../features/team/team.ts';
import type { TeamWithColor } from '../../../shared/identity/team-colors.ts';

export interface TeamRow {
  readonly tag: string;
  readonly name: string;
  readonly color: string | null;
  readonly divisions: TeamPageData['divisions'];
  readonly archived_at: string | null;
}

/** Une ligne de la vue `team_matches_view` (migration 20261224170000_team_page.sql). */
export interface TeamMatchViewRow {
  readonly match_id: string;
  readonly match_number: number;
  readonly matchday: number | null;
  readonly is_final: boolean;
  readonly winner_team: string;
  readonly mvp_nickname: string | null;
  readonly edition_id: string;
  readonly edition_name: string;
  readonly edition_date: string;
  readonly season_id: string | null;
  readonly team_a: string;
  readonly team_b: string;
  readonly won: boolean;
  /** Absentes tant que la base en ligne n'a pas les séries (ADR 0074). */
  readonly series_id?: string | null;
  readonly round?: Round | null;
  readonly best_of?: BestOf | null;
}

/**
 * Les équipes et leur couleur, archivées comprises : leurs anciens matchs restent.
 * Aucune si la lecture échoue : les écus restent neutres, et le classement de ligue ne
 * montre que les équipes qui ont joué. C'est aussi ce qui arrive
 * tant que la base en ligne n'a pas la colonne (ticket #38).
 */
export async function loadTeamColors(
  client: PostgrestClient,
  organization: string,
): Promise<readonly TeamWithColor[]> {
  const teams = await client
    .from('teams')
    .select('id, tag, name, color, divisions, archived_at')
    .eq('organization_id', organization)
    .overrideTypes<
      (Omit<TeamWithColor, 'archived'> & { archived_at: string | null })[],
      { merge: false }
    >();
  if (teams.error) return [];
  return teams.data.map(({ archived_at: archivedAt, ...team }) => ({
    ...team,
    archived: archivedAt !== null,
  }));
}
