import { SEASON_REWARD_KINDS } from '@arrakis/backend/domain';
import type { RewardWinner, ShownReward } from '../../../features/season/season.ts';
import type { PostgrestClient } from '@supabase/postgrest-js';

/** Une ligne de la table `season_rewards` (migration 20261224190000_season_rewards.sql). */
type SeasonRewardRow = { readonly player_id: string } & (
  | { readonly kind: 'seasonChampion' | 'breakthrough' | 'mostGames' }
  | {
      readonly kind: 'mostImproved';
      readonly rating_before: number;
      readonly rating_after: number;
    }
  | { readonly kind: 'mostEventMvps'; readonly titles: number }
  | {
      readonly kind: 'bestDuo';
      readonly partner_id: string;
      readonly games: number;
      readonly wins: number;
    }
);

/** Les récompenses d'une saison, dans l'ordre du domaine, et leurs gagnants. */
export async function loadRewards(
  client: PostgrestClient,
  organization: string,
  seasonId: string,
): Promise<{
  readonly rewards: readonly ShownReward[];
  readonly winners: ReadonlyMap<string, RewardWinner>;
}> {
  const rows = await client
    .from('season_rewards')
    .select('*')
    .eq('organization_id', organization)
    .eq('season_id', seasonId)
    .overrideTypes<SeasonRewardRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  if (rows.data.length === 0) return { rewards: [], winners: new Map() };

  const names = await client
    .from('players')
    .select('id, nickname, archived')
    .in(
      'id',
      rows.data.flatMap((row) =>
        row.kind === 'bestDuo' ? [row.player_id, row.partner_id] : [row.player_id],
      ),
    )
    .overrideTypes<(RewardWinner & { id: string })[], { merge: false }>();
  if (names.error) throw names.error;

  return {
    rewards: SEASON_REWARD_KINDS.flatMap((kind) =>
      rows.data.filter((row) => row.kind === kind).map(toReward),
    ),
    winners: new Map(names.data.map(({ id, ...winner }) => [id, winner])),
  };
}

/** Les contraintes de la table garantissent les valeurs propres à chaque récompense. */
function toReward(row: SeasonRewardRow): ShownReward {
  const playerId = row.player_id;
  switch (row.kind) {
    case 'seasonChampion':
    case 'breakthrough':
    case 'mostGames':
      return { kind: row.kind, playerId };
    case 'mostImproved':
      return {
        kind: row.kind,
        playerId,
        ratingBefore: row.rating_before,
        ratingAfter: row.rating_after,
      };
    case 'mostEventMvps':
      return { kind: row.kind, playerId, titles: row.titles };
    case 'bestDuo':
      return {
        kind: row.kind,
        playerIds: [playerId, row.partner_id],
        games: row.games,
        wins: row.wins,
      };
  }
}
