import type { PostgrestClient } from '@supabase/postgrest-js';
import type { GalleryData } from '../../features/gallery/gallery.ts';
import { organizationId } from './common/api.ts';
import { loadByLastSeason } from './common/last-season.ts';
import { toEntry, type LeaderboardViewRow } from './common/leaderboard.ts';
import { loadTeamColors } from './common/teams.ts';

/** Une ligne de la vue `gallery_view` (migration 20261223040000_gallery.sql). */
interface GalleryViewRow extends LeaderboardViewRow {
  readonly aliases: readonly string[];
}

/** Tous les joueurs, chacun avec la carte de sa dernière saison. */
export async function loadGallery(client: PostgrestClient, slug: string): Promise<GalleryData> {
  const organization = await organizationId(client, slug);
  const [seasons, teamColors] = await Promise.all([
    loadByLastSeason(client, organization, '*', (row: GalleryViewRow) => ({
      ...toEntry(row),
      aliases: row.aliases,
    })),
    loadTeamColors(client, organization),
  ]);
  return { seasons, teamColors };
}
