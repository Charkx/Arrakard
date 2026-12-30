import { championName, type EditionType, type Tier } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import { toMatches } from '../../features/edition/edition.ts';
import {
  playerHistory,
  type EditionGame,
  type HistoryGame,
  type HistoryPerformance,
  type HistorySeries,
  type OpenedGame,
} from '../../features/player/history.ts';
import { organizationId, UUID } from './common/api.ts';
import { seriesField, toMatchPlayer, type MatchViewRow } from './common/editions.ts';
import type { PlayerMatchViewRow } from './common/players.ts';
import { loadTeamColors } from './common/teams.ts';

interface PerformanceRow extends PlayerMatchViewRow {
  readonly edition_type: EditionType;
  readonly duration_seconds: number;
  readonly team: string;
}

const toPerformance = (row: PerformanceRow): HistoryPerformance => ({
  matchId: row.match_id,
  editionId: row.edition_id,
  editionName: row.edition_name,
  editionType: row.edition_type,
  editionDate: row.edition_date,
  seasonId: row.season_id,
  durationSeconds: row.duration_seconds,
  team: row.team,
  champion: championName(row.champion),
  result: row.result,
  kills: row.kills,
  deaths: row.deaths,
  assists: row.assists,
});

type GameRow = MatchViewRow & { readonly edition_id: string };

/** Le plus de lignes que l'API rend à la fois (`max_rows`). */
const PAGE_ROWS = 1000;

/**
 * Tous les matchs de ces éditions : une série se reconnaît à toutes ses manches, même celles qu'il
 * n'a pas jouées. La première ligne de rôle suffit : un joueur par côté.
 */
async function loadGames(
  client: PostgrestClient,
  organization: string,
  editionIds: readonly string[],
): Promise<EditionGame[]> {
  const rows: GameRow[] = [];
  let isComplete = false;
  while (!isComplete) {
    const page = await client
      .from('edition_matches_view')
      .select('*')
      .eq('organization_id', organization)
      .in('edition_id', editionIds)
      .eq('line', 0)
      .order('match_id')
      .order('side')
      .range(rows.length, rows.length + PAGE_ROWS - 1)
      .overrideTypes<GameRow[], { merge: false }>();
    if (page.error) throw page.error;
    rows.push(...page.data);
    isComplete = page.data.length < PAGE_ROWS;
  }
  return [...Map.groupBy(rows, (row) => row.match_id).values()].flatMap((sides) => {
    const [first] = sides;
    if (first === undefined) return [];
    const teamOf = (side: 'A' | 'B') => sides.find((row) => row.side === side)?.team ?? '';
    return {
      matchId: first.match_id,
      editionId: first.edition_id,
      matchNumber: first.match_number,
      matchday: first.matchday,
      isFinal: first.is_final,
      winnerTeam: first.winner_team,
      teamA: teamOf('A'),
      teamB: teamOf('B'),
      ...seriesField(first),
    };
  });
}

export async function loadPlayerHistory(
  client: PostgrestClient,
  slug: string,
  playerId: string,
): Promise<readonly HistorySeries[]> {
  if (!UUID.test(playerId)) return [];
  const organization = await organizationId(client, slug);
  const performances = await client
    .from('player_matches_view')
    .select('*')
    .eq('organization_id', organization)
    .eq('player_id', playerId)
    .overrideTypes<PerformanceRow[], { merge: false }>();
  if (performances.error) throw performances.error;
  if (performances.data.length === 0) return [];

  const editionIds = [...new Set(performances.data.map((row) => row.edition_id))];
  const [games, teams] = await Promise.all([
    loadGames(client, organization, editionIds),
    loadTeamColors(client, organization),
  ]);
  return playerHistory(performances.data.map(toPerformance), games, teams);
}

/** Les dix joueurs d'une partie, lus à son ouverture ; null si le match n'existe plus. */
export async function loadHistoryGame(
  client: PostgrestClient,
  { matchId, seasonId }: Pick<HistoryGame, 'matchId' | 'seasonId'>,
): Promise<OpenedGame | null> {
  const [rows, tiers] = await Promise.all([
    client
      .from('edition_matches_view')
      .select('*')
      .eq('match_id', matchId)
      .overrideTypes<MatchViewRow[], { merge: false }>(),
    loadTiers(client, seasonId),
  ]);
  if (rows.error) throw rows.error;
  const [players] = toMatches(rows.data.map(toMatchPlayer));
  return players === undefined ? null : { players, tiers };
}

/** Le palier de chaque joueur dans une saison ; aucun hors saison, ou si la lecture échoue. */
async function loadTiers(
  client: PostgrestClient,
  seasonId: string | null,
): Promise<ReadonlyMap<string, Tier>> {
  if (seasonId === null) return new Map();
  const cards = await client
    .from('leaderboard_view')
    .select('player_id, tier')
    .eq('season_id', seasonId)
    .overrideTypes<{ player_id: string; tier: Tier }[], { merge: false }>();
  return new Map(cards.data?.map((card) => [card.player_id, card.tier]));
}
