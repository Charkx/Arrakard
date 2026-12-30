import { leagueDivision } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import { performancesOf, toMatches } from '../../features/edition/edition.ts';
import type { TeamMatch, TeamMember, TeamPageData } from '../../features/team/team.ts';
import { organizationId, UUID } from './common/api.ts';
import { loadHiddenPlayerIds } from './common/hidden-players.ts';
import { findActiveSeason } from './common/seasons.ts';
import { loadSeasonCards } from './common/leaderboard.ts';
import { loadTeamColors, type TeamMatchViewRow, type TeamRow } from './common/teams.ts';
import {
  loadMatchRows,
  loadOngoingLeague,
  toHeader,
  type EditionPageRow,
} from './common/editions.ts';
import { loadScheduledMatches } from './common/scheduled-matches.ts';

/** La ligue en cours d'une de ces divisions, dans la saison active ; null s'il n'y en a pas. */
async function loadTeamLeague(
  client: PostgrestClient,
  organization: string,
  divisions: TeamPageData['divisions'],
): Promise<TeamPageData['league']> {
  if (divisions.length === 0) return null;
  const rows = await client
    .from('edition_page_view')
    .select('*')
    .eq('organization_id', organization)
    .eq('season_status', 'open')
    .overrideTypes<EditionPageRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  const editions = rows.data.map(toHeader).filter(({ type }) => {
    const division = leagueDivision(type);
    return division !== null && divisions.includes(division);
  });
  const league = await loadOngoingLeague(client, organization, editions);
  if (league === null) return null;
  const { editionId } = league.edition;
  return {
    ...league,
    scheduledMatches: await loadScheduledMatches(client, organization, editionId),
  };
}

/**
 * Les matchs de l'équipe avec leurs dix joueurs. La vue de l'équipe dit lesquels sont à elle ; le
 * reste vient de leurs éditions. S'il manque une partie d'un match, la lecture échoue : la page
 * oublierait sinon des titres ou d'anciens joueurs sans le dire.
 */
async function withPlayers(
  client: PostgrestClient,
  organization: string,
  rows: readonly TeamMatchViewRow[],
): Promise<readonly TeamMatch[]> {
  if (rows.length === 0) return [];
  const editionIds = [...new Set(rows.map((row) => row.edition_id))];
  const [editions, played] = await Promise.all([
    client
      .from('edition_page_view')
      .select('edition_id, type, season_name')
      .eq('organization_id', organization)
      .in('edition_id', editionIds)
      .overrideTypes<
        Pick<EditionPageRow, 'edition_id' | 'type' | 'season_name'>[],
        { merge: false }
      >(),
    Promise.all(editionIds.map((id) => loadMatchRows(client, organization, id))),
  ]);
  if (editions.error) throw editions.error;
  const editionById = new Map(editions.data.map((edition) => [edition.edition_id, edition]));
  const matchById = new Map(toMatches(played.flat()).map((match) => [match.matchId, match]));
  return rows.map((row) => {
    const edition = editionById.get(row.edition_id);
    const match = matchById.get(row.match_id);
    if (edition === undefined || match === undefined) {
      throw new Error(`Le match ${row.match_id} de l’équipe n’a pas pu être lu en entier.`);
    }
    const { lines: _lines, ...facts } = match;
    return {
      ...facts,
      editionId: row.edition_id,
      editionName: row.edition_name,
      editionDate: row.edition_date,
      editionType: edition.type,
      seasonId: row.season_id,
      seasonName: edition.season_name,
      won: row.won,
      performances: performancesOf(match),
    };
  });
}

export async function loadTeam(
  client: PostgrestClient,
  slug: string,
  teamId: string,
): Promise<TeamPageData | null> {
  if (!UUID.test(teamId)) return null;
  const [organization, season] = await Promise.all([
    organizationId(client, slug),
    findActiveSeason(client, slug),
  ]);
  const [team, stints, matches, entries, teamColors, hiddenPlayerIds] = await Promise.all([
    client
      .from('teams')
      .select('tag, name, color, divisions, archived_at')
      .eq('organization_id', organization)
      .eq('id', teamId)
      .maybeSingle<TeamRow>(),
    client
      .from('team_memberships')
      .select('player_id, status, players!inner(nickname, archived)')
      .eq('organization_id', organization)
      .eq('team_id', teamId)
      .is('left_on', null)
      .overrideTypes<
        {
          player_id: string;
          status: TeamMember['status'];
          players: { nickname: string; archived: boolean };
        }[],
        { merge: false }
      >(),
    client
      .from('team_matches_view')
      .select('*')
      .eq('organization_id', organization)
      .eq('team_id', teamId)
      .overrideTypes<TeamMatchViewRow[], { merge: false }>(),
    // Sans les notes, la page reste entière et dit qu'elles manquent.
    season === null ? [] : loadSeasonCards(client, season.id).catch(() => null),
    loadTeamColors(client, organization),
    loadHiddenPlayerIds(client, organization),
  ]);
  if (team.error) throw team.error;
  if (!team.data) return null;
  if (stints.error) throw stints.error;
  if (matches.error) throw matches.error;

  const cards = new Map(entries?.map((entry) => [entry.playerId, entry]));
  const { archived_at: archivedAt, ...identity } = team.data;
  // Un complément : sans sa ligue, la page s'affiche quand même.
  const [league, played] = await Promise.all([
    archivedAt === null
      ? loadTeamLeague(client, organization, identity.divisions).catch(() => null)
      : null,
    withPlayers(client, organization, matches.data),
  ]);
  return {
    teamId,
    ...identity,
    archived: archivedAt !== null,
    seasonName: season?.name ?? null,
    // Un joueur archivé est masqué des pages publiques (glossaire).
    roster: stints.data
      .filter((stint) => !stint.players.archived)
      .map((stint) => ({
        playerId: stint.player_id,
        nickname: stint.players.nickname,
        status: stint.status,
        card: cards.get(stint.player_id) ?? null,
      })),
    cardsUnread: entries === null,
    tiers: new Map(entries?.map((entry) => [entry.playerId, entry.tier])),
    hiddenPlayerIds,
    matches: played,
    teamColors,
    league,
  };
}
