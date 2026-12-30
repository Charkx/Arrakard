import type { PostgrestClient } from '@supabase/postgrest-js';
import { organizationId, UUID } from './common/api.ts';
import type { RecapViewRow } from './common/recaps.ts';

export async function loadRecapEdition(
  client: PostgrestClient,
  slug: string,
  publicationId: string,
): Promise<string | null> {
  if (!UUID.test(publicationId)) return null;
  const recap = await client
    .from('recap_view')
    .select('edition_id')
    .eq('organization_id', await organizationId(client, slug))
    .eq('publication_id', publicationId)
    .overrideTypes<Pick<RecapViewRow, 'edition_id'>[], { merge: false }>();
  if (recap.error) throw recap.error;
  return recap.data[0]?.edition_id ?? null;
}
