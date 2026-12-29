import type { PostgrestClient } from '@supabase/postgrest-js';
import type { RecapData } from '../../shared/recap/recap.ts';
import { organizationId, UUID } from './common/api.ts';
import { loadNewcomers, loadRisers, toRecap, type RecapViewRow } from './common/recaps.ts';

export async function loadRecap(
  client: PostgrestClient,
  slug: string,
  publicationId: string,
): Promise<RecapData | null> {
  if (!UUID.test(publicationId)) return null;
  const organization = await organizationId(client, slug);
  const [recap, risers, newcomers] = await Promise.all([
    client
      .from('recap_view')
      .select('*')
      .eq('organization_id', organization)
      .eq('publication_id', publicationId)
      .maybeSingle<RecapViewRow>(),
    loadRisers(client, organization, publicationId),
    loadNewcomers(client, organization, publicationId),
  ]);
  if (recap.error) throw recap.error;
  return recap.data && toRecap(recap.data, risers, newcomers);
}
