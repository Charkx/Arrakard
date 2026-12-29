import { leagueDivision } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { TeamMember, TeamPageData } from '../../features/team/team.ts';
import { organizationId, UUID } from './common/api.ts';
import { findActiveSeason } from './common/seasons.ts';
import { loadEntries } from './common/leaderboard.ts';
import { loadTeamColors, type TeamMatchViewRow, type TeamRow } from './common/teams.ts';
import { loadOngoingLeague, toHeader, type EditionPageRow } from './common/editions.ts';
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
  const [team, stints, matches, entries, teamColors] = await Promise.all([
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
    season === null ? [] : loadEntries(client, season.id).catch(() => null),
    loadTeamColors(client, organization),
  ]);
  if (team.error) throw team.error;
  if (!team.data) return null;
  if (stints.error) throw stints.error;
  if (matches.error) throw matches.error;

  const cards = new Map(entries?.map((entry) => [entry.playerId, entry]));
  const { archived_at: archivedAt, ...identity } = team.data;
  // Un complément : sans sa ligue, la page s'affiche quand même.
  const league =
    archivedAt === null
      ? await loadTeamLeague(client, organization, identity.divisions).catch(() => null)
      : null;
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
    matches: matches.data.map((m) => ({
      matchId: m.match_id,
      matchNumber: m.match_number,
      matchday: m.matchday,
      isFinal: m.is_final,
      winnerTeam: m.winner_team,
      mvp: m.mvp_nickname,
      editionId: m.edition_id,
      editionName: m.edition_name,
      editionDate: m.edition_date,
      inActiveSeason: season !== null && m.season_id === season.id,
      teamA: m.team_a,
      teamB: m.team_b,
      won: m.won,
    })),
    teamColors,
    league,
  };
}
