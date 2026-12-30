import { givesBadges, type BadgeKind, type EditionType } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { BadgeWinView } from '../../../features/player/player.ts';
import { todayInParis } from '../../../shared/today.ts';

/** Une ligne de la vue `player_badges_view` (migration 20261225110000_player_badges.sql). */
interface PlayerBadgeViewRow {
  readonly kind: BadgeKind;
  readonly count: number;
  readonly edition_id: string;
  readonly edition_name: string;
  readonly edition_type: EditionType;
  readonly edition_date: string;
  readonly closed_at: string | null;
  readonly has_published_results: boolean;
  readonly has_published_final: boolean;
  /** Absente avant la migration 20261230000000_card_badges.sql. */
  readonly season_id?: string | null;
}

/**
 * Les badges déjà gagnés par un joueur, une ligne par édition ; undefined s'ils ne se lisent pas.
 * Un joueur par lecture : ensemble, ils dépasseraient les 1000 lignes de l'API.
 */
export async function loadBadgeWins(
  client: PostgrestClient,
  playerId: string,
): Promise<readonly BadgeWinView[] | undefined> {
  const { data } = await client
    .from('player_badges_view')
    .select('*')
    .eq('player_id', playerId)
    .overrideTypes<PlayerBadgeViewRow[], { merge: false }>();
  return data?.filter(isAlreadyWon).map((row) => ({
    kind: row.kind,
    count: row.count,
    editionId: row.edition_id,
    editionName: row.edition_name,
    editionType: row.edition_type,
    editionDate: row.edition_date,
    seasonId: row.season_id ?? null,
  }));
}

/** Les badges de plusieurs joueurs ; sans ceux dont la lecture a échoué. */
export async function loadBadgeWinsOf(
  client: PostgrestClient,
  playerIds: readonly string[],
): Promise<ReadonlyMap<string, readonly BadgeWinView[]>> {
  const all = await Promise.all(
    playerIds.map(async (id) => ({ id, wins: await loadBadgeWins(client, id) })),
  );
  return new Map(all.flatMap(({ id, wins }) => (wins ? [[id, wins] as const] : [])));
}

const isAlreadyWon = (row: PlayerBadgeViewRow): boolean =>
  givesBadges(
    {
      type: row.edition_type,
      date: row.edition_date,
      closedAt: row.closed_at,
      hasPublishedResults: row.has_published_results,
      hasPublishedFinal: row.has_published_final,
    },
    todayInParis(),
  );
