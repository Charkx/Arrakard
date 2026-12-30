import type { PostgrestClient } from '@supabase/postgrest-js';
import { organizationId, UNKNOWN_COLUMN } from './common/api.ts';

/**
 * Les logos des équipes (colonne `logo_file`, ADR 0079). Lus à part des équipes : tant que la base
 * en ligne n'a pas la colonne, seuls les logos manquent.
 */
export async function loadTeamLogos(
  client: PostgrestClient,
  { api, organizationSlug }: { readonly api: string; readonly organizationSlug: string },
): Promise<ReadonlyMap<string, string> | null> {
  const teams = await client
    .from('teams')
    .select('id, logo_file')
    .eq('organization_id', await organizationId(client, organizationSlug))
    .not('logo_file', 'is', null)
    .overrideTypes<{ id: string; logo_file: string }[], { merge: false }>();
  if (teams.error?.code === UNKNOWN_COLUMN) return null;
  if (teams.error) throw teams.error;
  return new Map(
    teams.data.map((team) => [
      team.id,
      `${api}/storage/v1/object/public/team-logos/${team.logo_file}`,
    ]),
  );
}
