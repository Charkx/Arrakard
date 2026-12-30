import { groupByLastSeason } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { GalleryData } from '../../features/gallery/gallery.ts';
import { organizationId } from './common/api.ts';
import { toEntry, type LeaderboardViewRow } from './common/leaderboard.ts';
import { loadSeasons } from './common/seasons.ts';
import { loadTeamColors } from './common/teams.ts';

/** Une ligne de la vue `gallery_view` (migration 20261223040000_gallery.sql). */
interface GalleryViewRow extends LeaderboardViewRow {
  readonly aliases: readonly string[];
}

/**
 * Tous les joueurs, chacun avec la note de sa dernière saison. Une lecture par saison, comme la
 * recherche rapide (ADR 0084) : ensemble, elles dépasseraient les 1 000 lignes de l'API.
 */
export async function loadGallery(client: PostgrestClient, slug: string): Promise<GalleryData> {
  const organization = await organizationId(client, slug);
  const [seasons, teamColors] = await Promise.all([
    loadSeasons(client, organization).then((all) =>
      Promise.all(
        all.map(async ({ id, name, status }) => ({
          seasonId: id,
          name,
          closed: status === 'closed',
          players: await loadPlayers(client, id),
        })),
      ),
    ),
    loadTeamColors(client, organization),
  ]);
  return { seasons: groupByLastSeason(seasons), teamColors };
}

async function loadPlayers(client: PostgrestClient, seasonId: string) {
  const rows = await client
    .from('gallery_view')
    .select('*')
    .eq('season_id', seasonId)
    .eq('archived', false)
    .overrideTypes<GalleryViewRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  return rows.data.map((row) => ({ ...toEntry(row), aliases: row.aliases }));
}
