import { groupByLastSeason } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import { loadSeasons } from './seasons.ts';

/**
 * Tous les joueurs non archivés, rangés sous leur dernière saison, avec leur note d'alors. Une
 * lecture par saison : ensemble, elles dépasseraient les 1 000 lignes que l'API rend au plus.
 */
export async function loadByLastSeason<Row, Player extends { readonly playerId: string }>(
  client: PostgrestClient,
  organization: string,
  /** Les colonnes de `gallery_view` à lire. */
  columns: '*' | readonly (keyof Row & string)[],
  toPlayer: (row: Row) => Player,
) {
  const seasons = await loadSeasons(client, organization);
  const played = await Promise.all(
    seasons.map(async ({ id, name, status }) => {
      const rows = await client
        .from('gallery_view')
        .select(columns === '*' ? columns : columns.join(','))
        .eq('season_id', id)
        .eq('archived', false)
        .overrideTypes<Row[], { merge: false }>();
      if (rows.error) throw rows.error;
      return {
        seasonId: id,
        name,
        closed: status === 'closed',
        players: rows.data.map((row) => toPlayer(row)),
      };
    }),
  );
  return groupByLastSeason(played);
}
