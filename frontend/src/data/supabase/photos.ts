import type { PostgrestClient } from '@supabase/postgrest-js';
import { organizationId, UNKNOWN_FUNCTION } from './common/api.ts';

/**
 * Les photos des joueurs (fonction `player_photos`, ADR 0075). La base ne donne que le nom de
 * chaque image, tiré au hasard ; son adresse est celle de l'espace public du stockage.
 */
export async function loadPlayerPhotos(
  client: PostgrestClient,
  { api, organizationSlug }: { readonly api: string; readonly organizationSlug: string },
): Promise<ReadonlyMap<string, string> | null> {
  const rows = await client.rpc('player_photos', {
    org: await organizationId(client, organizationSlug),
  });
  // Le site déployé ne doit pas devancer la base (ticket #38).
  if (rows.error?.code === UNKNOWN_FUNCTION) return null;
  if (rows.error) throw rows.error;
  return new Map(
    (rows.data as readonly { player_id: string; file: string }[]).map((row) => [
      row.player_id,
      `${api}/storage/v1/object/public/player-photos/${row.file}`,
    ]),
  );
}
