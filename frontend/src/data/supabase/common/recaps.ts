import { compareRisers, type Tier } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { NamedNewcomer, NamedRiser, RecapData } from '../../../shared/recap/recap.ts';

/** Une ligne de la vue `recap_view` (migration 20261223000000_recaps.sql). */
export interface RecapViewRow {
  readonly publication_id: string;
  readonly published_at: string;
  readonly edition_id: string;
  readonly edition_name: string;
  readonly winner_team: string | null;
  readonly event_mvp_player_id: string | null;
  readonly event_mvp_nickname: string | null;
  readonly tier_change_count: number;
  readonly newcomer_count: number;
  /** Absent tant que la migration 20261223030000 n'est pas en ligne. */
  readonly emptied?: boolean;
}

/** Une ligne de la vue `recap_risers_view`. */
interface RecapRiserViewRow {
  readonly publication_id: string;
  readonly player_id: string;
  readonly nickname: string;
  readonly rating_before: number;
  readonly rating_after: number;
  readonly tier: Tier;
  readonly tier_up: boolean;
}

/** Une ligne de la vue `recap_newcomers_view` (migration 20261228000000_recap_newcomers.sql). */
interface RecapNewcomerViewRow {
  readonly publication_id: string;
  readonly player_id: string;
  readonly nickname: string;
  readonly rating: number;
  readonly tier: Tier;
}

/** Donne à chaque récap ceux qui montent et les nouveaux, dans l'ordre du récap. */
export async function withPlayers(
  client: PostgrestClient,
  organization: string,
  recaps: readonly RecapViewRow[],
): Promise<readonly RecapData[]> {
  if (recaps.length === 0) return [];
  const publicationIds = recaps.map((recap) => recap.publication_id);
  const [risers, newcomers] = await Promise.all([
    client
      .from('recap_risers_view')
      .select('*')
      .eq('organization_id', organization)
      .in('publication_id', publicationIds)
      .overrideTypes<RecapRiserViewRow[], { merge: false }>(),
    client
      .from('recap_newcomers_view')
      .select('*')
      .eq('organization_id', organization)
      .in('publication_id', publicationIds)
      .order('rating', { ascending: false })
      .order('player_id')
      .overrideTypes<RecapNewcomerViewRow[], { merge: false }>(),
  ]);
  if (risers.error) throw risers.error;
  return recaps.map((recap) => {
    const isOfRecap = (row: { readonly publication_id: string }) =>
      row.publication_id === recap.publication_id;
    return toRecap(
      recap,
      risers.data.filter(isOfRecap).map(toRiser).sort(compareRisers),
      // Aucun si la base n'a pas encore la vue, ou ne répond pas : le récap dit leur nombre.
      (newcomers.data ?? []).filter(isOfRecap).map(toNewcomer),
    );
  });
}

const toRiser = (r: RecapRiserViewRow): NamedRiser => ({
  playerId: r.player_id,
  nickname: r.nickname,
  ratingBefore: r.rating_before,
  ratingAfter: r.rating_after,
  tier: r.tier,
  tierUp: r.tier_up,
});

const toNewcomer = (r: RecapNewcomerViewRow): NamedNewcomer => ({
  playerId: r.player_id,
  nickname: r.nickname,
  rating: r.rating,
  tier: r.tier,
});

const toRecap = (
  row: RecapViewRow,
  risers: RecapData['risers'],
  newcomers: RecapData['newcomers'],
): RecapData => ({
  publicationId: row.publication_id,
  publishedAt: row.published_at,
  editionId: row.edition_id,
  editionName: row.edition_name,
  winnerTeam: row.winner_team,
  eventMvp:
    row.event_mvp_player_id === null || row.event_mvp_nickname === null
      ? null
      : { playerId: row.event_mvp_player_id, nickname: row.event_mvp_nickname },
  risers,
  tierChangeCount: row.tier_change_count,
  newcomerCount: row.newcomer_count,
  newcomers,
});
