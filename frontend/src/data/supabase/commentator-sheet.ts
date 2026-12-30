import { teamsAreRosters, type EditionType } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { CommentatorSheetData } from '../../features/commentator-sheet/commentator-sheet.ts';
import { leftToPlay } from '../../shared/scheduled-matches.ts';
import { organizationId, UUID } from './common/api.ts';
import { findActiveSeason } from './common/seasons.ts';
import { loadEntries } from './common/leaderboard.ts';
import type { PlayerMatchViewRow } from './common/players.ts';
import type { TeamMatchViewRow, TeamRow } from './common/teams.ts';
import { rowsOf, seriesField, type EditionPageRow } from './common/editions.ts';
import { loadScheduledMatches } from './common/scheduled-matches.ts';

export async function loadCommentatorSheet(
  client: PostgrestClient,
  slug: string,
  editionId: string,
  [teamA, teamB]: readonly [string, string],
): Promise<CommentatorSheetData | null> {
  if (![editionId, teamA, teamB].every((id) => UUID.test(id))) return null;
  // La base écrit ses identifiants en minuscules ; une adresse peut les écrire autrement.
  const teamIds = [teamA.toLowerCase(), teamB.toLowerCase()] as const;
  if (teamIds[0] === teamIds[1]) return null;
  const [organization, season] = await Promise.all([
    organizationId(client, slug),
    findActiveSeason(client, slug),
  ]);
  const [[edition], teams, stints, matches, editionTypes, entries, scheduled] = await Promise.all([
    rowsOf(client, 'edition_page_view', organization, editionId, (row: EditionPageRow) => row),
    client
      .from('teams')
      // Pas de colonnes nommées : une seule absente de la base en ligne ferait échouer la lecture.
      .select('*')
      .eq('organization_id', organization)
      .in('id', teamIds)
      .overrideTypes<(TeamRow & { id: string })[], { merge: false }>(),
    client
      .from('team_memberships')
      .select('team_id, player_id, players!inner(nickname, archived)')
      .eq('organization_id', organization)
      .in('team_id', teamIds)
      .eq('status', 'starter')
      .is('left_on', null)
      .overrideTypes<StarterRow[], { merge: false }>(),
    client
      .from('team_matches_view')
      .select('*')
      .eq('organization_id', organization)
      .in('team_id', teamIds)
      .overrideTypes<(TeamMatchViewRow & { team_id: string })[], { merge: false }>(),
    // Le type d'une édition donne le format de ses anciens matchs (ADR 0074).
    client
      .from('editions_view')
      .select('edition_id, type')
      .eq('organization_id', organization)
      .overrideTypes<{ edition_id: string; type: EditionType }[], { merge: false }>(),
    // Sans les notes, la page reste entière et dit qu'elles manquent.
    season === null ? [] : loadEntries(client, season.id).catch(() => null),
    loadScheduledMatches(client, organization, editionId),
  ]);
  if (teams.error) throw teams.error;
  if (stints.error) throw stints.error;
  if (!edition || !teamsAreRosters(edition.type)) return null;

  // Un joueur archivé est masqué des pages publiques (glossaire).
  const starters = stints.data.filter((stint) => !stint.players.archived);
  const { performances, eventMvps } = await loadStarterSeasons(
    client,
    organization,
    season?.id ?? null,
    starters.map((starter) => starter.player_id),
  );
  const cards = new Map(entries?.map((entry) => [entry.playerId, entry]));

  const typeOf = new Map(editionTypes.data?.map((row) => [row.edition_id, row.type]));

  const toTeam = (teamId: string): CommentatorSheetData['teams'][number] | null => {
    const team = teams.data.find(({ id }) => id === teamId);
    if (!team) return null;
    return {
      team: {
        id: team.id,
        tag: team.tag,
        name: team.name,
        color: team.color ?? null,
        divisions: team.divisions,
        archived: team.archived_at !== null,
      },
      starters: starters
        .filter((starter) => starter.team_id === teamId)
        .map(({ player_id: playerId, players: { nickname } }) => ({
          playerId,
          nickname,
          card: cards.get(playerId) ?? null,
          performances: performances
            .filter((row) => row.player_id === playerId)
            .map((row) => ({
              champion: row.champion,
              editionId: row.edition_id,
              editionDate: row.edition_date,
              matchNumber: row.match_number,
              result: row.result,
              kills: row.kills,
              deaths: row.deaths,
              assists: row.assists,
            })),
          eventMvps: eventMvps.filter((mvp) => mvp === playerId).length,
        })),
      // Sans une des deux vues, la page reste entière et dit que les confrontations manquent.
      matches: (matches.data ?? [])
        .filter((match) => match.team_id === teamId)
        .flatMap((match) => {
          const editionType = typeOf.get(match.edition_id);
          if (editionType === undefined) return [];
          return {
            matchId: match.match_id,
            matchNumber: match.match_number,
            matchday: match.matchday,
            isFinal: match.is_final,
            editionId: match.edition_id,
            editionName: match.edition_name,
            editionDate: match.edition_date,
            editionType,
            won: match.won,
            ...seriesField(match),
          };
        }),
    };
  };
  const [a, b] = [toTeam(teamIds[0]), toTeam(teamIds[1])];
  if (a === null || b === null) return null;
  // Dans l'ordre de l'adresse : le match retour inverse souvent les côtés.
  const [match, another] = leftToPlay(scheduled).filter(({ teams }) =>
    teams.every(({ id }, side) => id === teamIds[side]),
  );
  return {
    edition: { editionId: edition.edition_id, name: edition.name },
    // La même affiche deux fois : l'adresse ne dit pas laquelle, la fiche se tait.
    matchday: another === undefined ? (match?.matchday ?? null) : null,
    teams: [a, b],
    cardsUnread: entries === null,
    // Un match sans le type de son édition ne se range pas : mieux vaut le dire que l'oublier.
    matchesUnread:
      matches.error !== null || matches.data.some(({ edition_id: id }) => !typeOf.has(id)),
  };
}

interface StarterRow {
  readonly team_id: string;
  readonly player_id: string;
  readonly players: { readonly nickname: string; readonly archived: boolean };
}

/** Les parties de ces joueurs dans la saison active, et les MVP de soirée qu'ils y ont gagnés. */
async function loadStarterSeasons(
  client: PostgrestClient,
  organization: string,
  seasonId: string | null,
  playerIds: readonly string[],
): Promise<{
  readonly performances: readonly (PlayerMatchViewRow & { readonly player_id: string })[];
  /** Un identifiant de joueur par titre. */
  readonly eventMvps: readonly string[];
}> {
  if (seasonId === null || playerIds.length === 0) return { performances: [], eventMvps: [] };
  const [performances, titles] = await Promise.all([
    client
      .from('player_matches_view')
      .select('*')
      .eq('organization_id', organization)
      .eq('season_id', seasonId)
      .in('player_id', playerIds)
      .overrideTypes<(PlayerMatchViewRow & { player_id: string })[], { merge: false }>(),
    client
      .from('editions')
      .select('event_mvp_player_id')
      .eq('organization_id', organization)
      .eq('season_id', seasonId)
      .is('archived_at', null)
      .in('event_mvp_player_id', playerIds)
      .overrideTypes<{ event_mvp_player_id: string }[], { merge: false }>(),
  ]);
  if (performances.error) throw performances.error;
  return {
    performances: performances.data,
    // Une anecdote de moins : sans eux, la fiche s'affiche quand même.
    eventMvps: (titles.data ?? []).map((row) => row.event_mvp_player_id),
  };
}
