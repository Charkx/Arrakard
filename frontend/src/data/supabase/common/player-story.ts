import {
  isExternal,
  leaderboardPosition,
  playerTitles,
  type LineupLine,
} from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type {
  PlayerPageData,
  PlayerStory,
  SeasonRanking,
} from '../../../features/player/player.ts';
import { allRows } from './api.ts';
import type { MatchViewRow } from './editions.ts';
import { loadEntries } from './leaderboard.ts';

const COLUMNS =
  'match_id, edition_id, match_number, is_final, winner_team, line, side, player_id, nickname, role, result';

type StoryRow = Pick<
  MatchViewRow,
  'match_id' | 'match_number' | 'is_final' | 'winner_team' | 'player_id' | 'nickname'
> &
  Pick<LineupLine, 'side' | 'role' | 'result'> & { readonly edition_id: string };

/**
 * Ses titres et les dix joueurs de ses matchs, en une lecture : tous les matchs de ses éditions,
 * parce qu'une finale peut se jouer sans lui (ADR 0081). Undefined si elle échoue.
 */
export async function loadStory(
  client: PostgrestClient,
  organization: string,
  { matches, teams, badges = [] }: Pick<PlayerPageData, 'matches' | 'teams' | 'badges'>,
): Promise<PlayerStory | undefined> {
  const editionIds = [...new Set(matches.map(({ editionId }) => editionId))];
  const rows =
    editionIds.length === 0
      ? []
      : await allRows((from, to) =>
          client
            .from('edition_matches_view')
            .select(COLUMNS)
            .eq('organization_id', organization)
            .in('edition_id', editionIds)
            .order('match_id')
            .order('line')
            .order('side')
            .range(from, to)
            .overrideTypes<StoryRow[], { merge: false }>(),
        ).catch(() => undefined);
  if (rows === undefined) return undefined;

  const names = new Map(
    [...matches, ...badges].map(({ editionId, editionName }) => [editionId, editionName]),
  );
  const titles = playerTitles(
    {
      games: matches,
      matches: [...Map.groupBy(rows, (row) => row.match_id).values()].flatMap(([row]) =>
        row === undefined
          ? []
          : {
              editionId: row.edition_id,
              matchNumber: row.match_number,
              isFinal: row.is_final,
              winnerTeam: row.winner_team,
            },
      ),
      // Un événement externe n'a pas de match : son badge « Champion » dit qu'il est gagné.
      attended: badges
        .filter(({ kind, editionType }) => kind === 'champion' && isExternal(editionType))
        .map((badge) => ({ ...badge, arrakisWon: true })),
    },
    teams,
  );
  const own = new Set(matches.map(({ matchId }) => matchId));
  return {
    titles: titles.map(({ editionId, seasonId }) => ({
      editionId,
      name: names.get(editionId) ?? '',
      seasonId,
    })),
    lineups: rows
      .filter((row) => own.has(row.match_id))
      .map((row) => ({
        matchId: row.match_id,
        side: row.side,
        playerId: row.player_id,
        nickname: row.nickname,
        role: row.role,
        result: row.result,
      })),
  };
}

/** Le classement d'une saison ; celui d'une saison close garde les archivés (ADR 0081). */
export async function loadRanking(
  client: PostgrestClient,
  playerId: string,
  { seasonId, isActive }: { readonly seasonId: string; readonly isActive: boolean },
): Promise<SeasonRanking | undefined> {
  const entries = await loadEntries(client, seasonId).catch(() => undefined);
  return (
    entries && {
      position: leaderboardPosition(
        isActive ? entries : entries.map((entry) => ({ ...entry, archived: false })),
        playerId,
      ),
      players: new Map(entries.map((e) => [e.playerId, { tier: e.tier, archived: e.archived }])),
    }
  );
}
