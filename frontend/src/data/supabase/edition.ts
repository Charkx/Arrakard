import {
  compareNames,
  isExternal,
  topRiser,
  type BannerPattern,
  type Tier,
} from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import {
  toMatches,
  type EditionPageData,
  type SeasonCard,
  type StandingRow,
} from '../../features/edition/edition.ts';
import type { ListedEdition } from '../../features/editions/editions.ts';
import type { RegisteredPlayer } from '../../shared/registration/registration.ts';
import { organizationId, UNKNOWN_VIEW, UUID } from './common/api.ts';
import { toEntry, type LeaderboardViewRow } from './common/leaderboard.ts';
import { loadTeamColors } from './common/teams.ts';
import {
  rowsOf,
  toHeader,
  toMatchPlayer,
  toStartTime,
  type EditionPageRow,
  type StandingViewRow,
} from './common/editions.ts';
import { loadScheduledMatches } from './common/scheduled-matches.ts';
import { toRiser, type RecapRiserViewRow, type RecapViewRow } from './common/recaps.ts';

/** Une ligne de la vue `editions_view` (migration 20261224000000_editions_list.sql). */
interface EditionsViewRow {
  readonly edition_id: string;
  readonly name: string;
  readonly type: ListedEdition['type'];
  readonly date: string;
  // Absente tant que la base en ligne n'a pas la migration de l'heure de début (ticket #227).
  readonly start_time?: string | null;
  readonly subtitle: string | null;
  readonly location: string | null;
  readonly banner_pattern: BannerPattern | null;
  readonly streamed: boolean;
  readonly closed_at: string | null;
  readonly has_published_results: boolean;
  readonly has_published_final: boolean;
  readonly final_games: readonly {
    readonly match_number: number;
    readonly winner_team: string;
  }[];
  readonly arrakis_won: boolean | null;
  readonly event_mvp_nickname: string | null;
  readonly last_matchday: number | null;
}

/**
 * Les éditions des saisons clôturées, que `editions_view` ne distingue pas ; aucune si la lecture
 * échoue : la liste s'affiche quand même, et une ligue sans finale y paraît « en cours ».
 */
async function loadEditionsOfClosedSeasons(
  client: PostgrestClient,
  organization: string,
): Promise<ReadonlySet<string>> {
  const rows = await client
    .from('edition_page_view')
    .select('edition_id')
    .eq('organization_id', organization)
    .eq('season_status', 'closed')
    .overrideTypes<Pick<EditionPageRow, 'edition_id'>[], { merge: false }>();
  return new Set(rows.data?.map((row) => row.edition_id));
}

export async function loadEditions(
  client: PostgrestClient,
  slug: string,
): Promise<readonly ListedEdition[]> {
  const organization = await organizationId(client, slug);
  const [rows, inClosedSeasons] = await Promise.all([
    client
      .from('editions_view')
      .select('*')
      .eq('organization_id', organization)
      .overrideTypes<EditionsViewRow[], { merge: false }>(),
    loadEditionsOfClosedSeasons(client, organization),
  ]);
  if (rows.error) throw rows.error;

  return rows.data.map((row) => ({
    editionId: row.edition_id,
    name: row.name,
    type: row.type,
    date: row.date,
    startTime: toStartTime(row.start_time),
    subtitle: row.subtitle,
    location: row.location,
    bannerPattern: row.banner_pattern,
    streamed: row.streamed,
    closedAt: row.closed_at,
    seasonClosed: inClosedSeasons.has(row.edition_id),
    hasPublishedResults: row.has_published_results,
    hasPublishedFinal: row.has_published_final,
    finalGames: row.final_games.map((game) => ({
      matchNumber: game.match_number,
      winnerTeam: game.winner_team,
      isFinal: true,
    })),
    arrakisWon: row.arrakis_won,
    eventMvp: row.event_mvp_nickname,
    lastMatchday: row.last_matchday,
  }));
}

export async function loadEdition(
  client: PostgrestClient,
  slug: string,
  editionId: string,
): Promise<EditionPageData | null> {
  if (!UUID.test(editionId)) return null;
  const organization = await organizationId(client, slug);
  const [header] = await rowsOf(
    client,
    'edition_page_view',
    organization,
    editionId,
    (row: EditionPageRow) => row,
  );
  if (!header) return null;

  const [
    standings,
    matchRows,
    participants,
    fromRecaps,
    eventMvpProfileId,
    cards,
    teamColors,
    scheduledMatches,
  ] = await Promise.all([
    rowsOf(client, 'edition_standings_view', organization, editionId, toStanding),
    rowsOf(client, 'edition_matches_view', organization, editionId, toMatchPlayer),
    rowsOf(client, 'edition_participants_view', organization, editionId, (r: ParticipantRow) => ({
      playerId: r.player_id,
      nickname: r.nickname,
    })),
    // Un chiffre clé et un lien de plus : sans eux, la page s'affiche quand même.
    loadFromRecaps(client, organization, editionId).catch(() => ({
      lastRecapId: null,
      topRiser: null,
    })),
    loadEventMvpProfileId(client, organization, editionId),
    // Sans les cartes non plus : null, et la page dit qu'elles manquent.
    loadSeasonCards(client, header).catch(() => null),
    loadTeamColors(client, organization),
    loadScheduledMatches(client, organization, editionId),
  ]);
  return {
    edition: toHeader(header),
    // À rang égal, l'ordre du domaine : par pseudo.
    standings: standings.sort((a, b) => a.rank - b.rank || compareNames(a.nickname, b.nickname)),
    matches: toMatches(matchRows),
    scheduledMatches,
    participants: participants.sort((a, b) => a.nickname.localeCompare(b.nickname)),
    ...fromRecaps,
    eventMvpProfileId,
    cards,
    teamColors,
  };
}

/**
 * Les cartes de la saison de l'édition, telles qu'elle les a laissées si elle est
 * close. Un joueur archivé n'a plus de carte publique (glossaire).
 */
async function loadSeasonCards(
  client: PostgrestClient,
  { season_id: seasonId, match_count: matchCount, type }: EditionPageRow,
): Promise<readonly SeasonCard[]> {
  // Sans match, personne à montrer, sauf les participants d'un événement externe.
  if (seasonId === null || (matchCount === 0 && !isExternal(type))) return [];
  const rows = await client
    .from('leaderboard_view')
    .select('*')
    .eq('season_id', seasonId)
    .overrideTypes<LeaderboardViewRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  return rows.data.map(toEntry).filter((entry) => !entry.archived);
}

/** Une ligne de la vue `edition_registrations_view` (migration 20261224100000_registration.sql). */
interface RegistrationViewRow {
  readonly role: RegisteredPlayer['role'];
  readonly player_id: string | null;
  readonly nickname: string;
  readonly rating: number | null;
  readonly tier: Tier | null;
  readonly team_tag: string | null;
}

export async function loadRegistrations(
  client: PostgrestClient,
  slug: string,
  editionId: string,
): Promise<readonly RegisteredPlayer[] | null> {
  const rows = await client
    .from('edition_registrations_view')
    .select('*')
    .eq('organization_id', await organizationId(client, slug))
    .eq('edition_id', editionId)
    .overrideTypes<RegistrationViewRow[], { merge: false }>();
  // Le site déployé ne doit pas devancer la base (ticket #38).
  if (rows.error?.code === UNKNOWN_VIEW) return null;
  if (rows.error) throw rows.error;
  return rows.data.map((row) => ({
    playerId: row.player_id,
    nickname: row.nickname,
    role: row.role,
    rating: row.rating,
    tier: row.tier,
    teamTag: row.team_tag,
  }));
}

/** Les récaps d'une édition, du plus récent au plus ancien. */
async function loadEditionRecaps(
  client: PostgrestClient,
  organization: string,
  editionId: string,
): Promise<readonly RecapViewRow[]> {
  const recaps = await client
    .from('recap_view')
    .select('*')
    .eq('organization_id', organization)
    .eq('edition_id', editionId)
    // Le même ordre que le dernier récap de l'accueil.
    .order('published_at', { ascending: false })
    .order('publication_id', { ascending: false })
    .overrideTypes<RecapViewRow[], { merge: false }>();
  if (recaps.error) throw recaps.error;
  return recaps.data;
}

/**
 * Ce que la page d'une édition tire de ses récaps : le dernier dont il reste un match, et le
 * plus grand gain d'un joueur dans l'un d'eux.
 */
async function loadFromRecaps(
  client: PostgrestClient,
  organization: string,
  editionId: string,
): Promise<Pick<EditionPageData, 'lastRecapId' | 'topRiser'>> {
  const recaps = await loadEditionRecaps(client, organization, editionId);
  return {
    lastRecapId: recaps.find((recap) => recap.emptied !== true)?.publication_id ?? null,
    // Sans elle, le lien vers le récap reste.
    topRiser: await loadTopRiser(client, organization, recaps).catch(() => null),
  };
}

/** Le plus grand gain d'un joueur dans un de ces récaps ; null si personne ne monte. */
async function loadTopRiser(
  client: PostgrestClient,
  organization: string,
  recaps: readonly RecapViewRow[],
): Promise<EditionPageData['topRiser']> {
  if (recaps.length === 0) return null;
  // `recap_risers_view` ne connaît que la publication : on passe par les récaps de l'édition.
  const risers = await client
    .from('recap_risers_view')
    .select('*')
    .eq('organization_id', organization)
    .in(
      'publication_id',
      recaps.map((recap) => recap.publication_id),
    )
    .overrideTypes<RecapRiserViewRow[], { merge: false }>();
  if (risers.error) throw risers.error;

  const top = topRiser(risers.data.map(toRiser));
  if (top === null) return null;
  const { playerId, nickname } = top.riser;
  return {
    profileId: await profileIdOf(client, organization, playerId),
    nickname,
    gain: top.gain,
  };
}

/** Le profil du MVP de soirée d'une édition ; null sans MVP, ou s'il n'a pas de page. */
async function loadEventMvpProfileId(
  client: PostgrestClient,
  organization: string,
  editionId: string,
): Promise<string | null> {
  // `edition_page_view` ne donne que son pseudo.
  const editions = await client
    .from('editions')
    .select('event_mvp_player_id')
    .eq('organization_id', organization)
    .eq('id', editionId)
    .overrideTypes<{ event_mvp_player_id: string | null }[], { merge: false }>();
  const playerId = editions.data?.[0]?.event_mvp_player_id ?? null;
  return playerId === null ? null : profileIdOf(client, organization, playerId);
}

/**
 * L'identifiant d'un joueur s'il a une page ; null s'il est archivé ou fusionné. Null aussi
 * quand la lecture échoue : son nom reste, sans lien.
 */
async function profileIdOf(
  client: PostgrestClient,
  organization: string,
  playerId: string,
): Promise<string | null> {
  const players = await client
    .from('players')
    .select('id, archived, merged_into')
    .eq('organization_id', organization)
    .eq('id', playerId)
    .overrideTypes<
      { id: string; archived: boolean; merged_into: string | null }[],
      { merge: false }
    >();
  const player = players.data?.[0];
  return player && !player.archived && player.merged_into === null ? player.id : null;
}

const toStanding = (r: StandingViewRow): StandingRow => ({
  playerId: r.player_id,
  nickname: r.nickname,
  rank: r.rank,
  team: r.team,
  role: r.role,
  champion: r.champion,
  wins: r.wins,
  losses: r.losses,
  kills: r.kills,
  deaths: r.deaths,
  assists: r.assists,
  isEventMvp: r.is_event_mvp,
  resultPoints: r.result_points,
  statPoints: r.stat_points,
  mvpPoints: r.mvp_points,
  points: r.points,
});

interface ParticipantRow {
  readonly player_id: string;
  readonly nickname: string;
}
