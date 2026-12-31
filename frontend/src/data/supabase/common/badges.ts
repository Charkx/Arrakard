import { givesBadges, type BadgeKind, type EditionType } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { BadgeWinView } from '../../../features/player/player.ts';
import { todayInParis } from '../../../shared/today.ts';
import { allRows } from './api.ts';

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

/** Les badges déjà gagnés par un joueur, une ligne par édition ; undefined s'ils ne se lisent pas. */
export async function loadBadgeWins(
  client: PostgrestClient,
  playerId: string,
): Promise<readonly BadgeWinView[] | undefined> {
  const { data } = await client
    .from('player_badges_view')
    .select('*')
    .eq('player_id', playerId)
    .overrideTypes<PlayerBadgeViewRow[], { merge: false }>();
  return data?.filter(isAlreadyWon).map(toWin);
}

const toWin = (row: PlayerBadgeViewRow): BadgeWinView => ({
  kind: row.kind,
  count: row.count,
  editionId: row.edition_id,
  editionName: row.edition_name,
  editionType: row.edition_type,
  editionDate: row.edition_date,
  seasonId: row.season_id ?? null,
});

/**
 * Les badges de plusieurs joueurs, lus ensemble : une page de cartes ferait sinon une lecture par
 * carte. Aucun joueur s'ils ne se lisent pas.
 */
export async function loadBadgeWinsOf(
  client: PostgrestClient,
  playerIds: readonly string[],
): Promise<ReadonlyMap<string, readonly BadgeWinView[]>> {
  const rows = await allRows((from, to) =>
    client
      .from('player_badges_view')
      .select('*')
      .in('player_id', playerIds)
      .order('player_id')
      .order('kind')
      .order('edition_id')
      .range(from, to)
      .overrideTypes<(PlayerBadgeViewRow & { player_id: string })[], { merge: false }>(),
  ).catch(() => null);
  if (rows === null) return new Map();
  const wins = Map.groupBy(rows.filter(isAlreadyWon), (row) => row.player_id);
  return new Map(playerIds.map((id) => [id, (wins.get(id) ?? []).map(toWin)]));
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
