import type { PostgrestClient } from '@supabase/postgrest-js';

/** La saison active, cherchée par le slug de l'organisation ; null s'il n'y en a pas. */
export async function findActiveSeason(client: PostgrestClient, slug: string) {
  const season = await client
    .from('seasons')
    .select('id, name, planned_end_date, organizations!inner(slug)')
    .eq('organizations.slug', slug)
    .eq('status', 'open')
    .maybeSingle<{ id: string; name: string; planned_end_date: string | null }>();
  if (season.error) throw season.error;
  return season.data;
}
