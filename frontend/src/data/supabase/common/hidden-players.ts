import type { PostgrestClient } from '@supabase/postgrest-js';

/** Les joueurs sans fiche : archivés ou fusionnés. Null si la lecture échoue. */
export async function loadHiddenPlayerIds(
  client: PostgrestClient,
  organization: string,
): Promise<ReadonlySet<string> | null> {
  const players = await client
    .from('players')
    .select('id')
    .eq('organization_id', organization)
    .or('archived.eq.true,merged_into.not.is.null')
    .overrideTypes<{ id: string }[], { merge: false }>();
  return players.error ? null : new Set(players.data.map(({ id }) => id));
}
