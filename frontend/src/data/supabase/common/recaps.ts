import { compareRisers, type Tier } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { NamedNewcomer, RecapData } from '../../../shared/recap/recap.ts';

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
export interface RecapRiserViewRow {
  readonly player_id: string;
  readonly nickname: string;
  readonly rating_before: number;
  readonly rating_after: number;
  readonly tier: Tier;
  readonly tier_up: boolean;
}

export const toRiser = (r: RecapRiserViewRow) => ({
  playerId: r.player_id,
  nickname: r.nickname,
  ratingBefore: r.rating_before,
  ratingAfter: r.rating_after,
  tier: r.tier,
  tierUp: r.tier_up,
});

/** Ceux qui montent avec une publication, dans l'ordre du récap. */
export async function loadRisers(
  client: PostgrestClient,
  organization: string,
  publicationId: string,
) {
  const risers = await client
    .from('recap_risers_view')
    .select('*')
    .eq('organization_id', organization)
    .eq('publication_id', publicationId)
    .overrideTypes<RecapRiserViewRow[], { merge: false }>();
  if (risers.error) throw risers.error;
  return risers.data.map(toRiser).sort(compareRisers);
}

/** Une ligne de la vue `recap_newcomers_view` (migration 20261228000000_recap_newcomers.sql). */
interface RecapNewcomerViewRow {
  readonly player_id: string;
  readonly nickname: string;
  readonly rating: number;
  readonly tier: Tier;
}

/**
 * Les nouveaux d'une publication, dans l'ordre du récap. Aucun si la base n'a pas encore la
 * vue, ou ne répond pas : le récap s'affiche quand même, avec leur nombre.
 */
export async function loadNewcomers(
  client: PostgrestClient,
  organization: string,
  publicationId: string,
): Promise<readonly NamedNewcomer[]> {
  const newcomers = await client
    .from('recap_newcomers_view')
    .select('*')
    .eq('organization_id', organization)
    .eq('publication_id', publicationId)
    .order('rating', { ascending: false })
    .order('player_id')
    .overrideTypes<RecapNewcomerViewRow[], { merge: false }>();
  if (newcomers.error) return [];
  return newcomers.data.map(({ player_id, nickname, rating, tier }) => ({
    playerId: player_id,
    nickname,
    rating,
    tier,
  }));
}

export const toRecap = (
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
  emptied: row.emptied === true,
});
