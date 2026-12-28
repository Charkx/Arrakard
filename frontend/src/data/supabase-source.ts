import {
  cardChampions,
  championName,
  compareNames,
  compareRisers,
  editionStatus,
  isExternal,
  leagueDivision,
  OFFICIAL_SCORING,
  parseScoring,
  SEASON_REWARD_KINDS,
  seasonScope,
  shownCustomization,
  teamsAreRosters,
  topRiser,
  type BadgeKind,
  type BannerPattern,
  type Division,
  type EditionType,
  type RatingBreakdown,
  type RatingShift,
  type RecentForm,
  type Role,
  type StoredLook,
  type Tier,
} from '@arrakis/backend/domain';
import type {
  AlbumData,
  AlbumReward,
  AlbumSeason,
  PlayerSeasonReview,
  RewardWinner,
} from '../features/album/album.ts';
import { PostgrestClient } from '@supabase/postgrest-js';
import type { CommentatorSheetData } from '../features/commentator-sheet/commentator-sheet.ts';
import {
  toMatches,
  type EditionHeader,
  type EditionPageData,
  type MatchPlayerRow,
  type SeasonCard,
  type StandingRow,
} from '../features/edition/edition.ts';
import type { ListedEdition } from '../features/editions/editions.ts';
import type { GalleryData } from '../features/gallery/gallery.ts';
import { followedLeague, type HomeData, type HomeRecap } from '../features/home/home.ts';
import type { LeaderboardData, LeaderboardEntry } from '../features/leaderboard/leaderboard.ts';
import type { CardDetails } from '../shared/components/PlayerCard.tsx';
import { finalScore } from '../shared/final-score.ts';
import type { PublishedPatchNote } from '../features/patch-notes/patch-notes.ts';
import type { PlayerShift } from '../shared/rating-shifts/rating-shifts.ts';
import type { TeamMember, TeamPageData } from '../features/team/team.ts';
import type { NamedNewcomer, RecapData } from '../shared/recap/recap.ts';
import type { RegisteredPlayer } from '../shared/registration/registration.ts';
import { leftToPlay, type ScheduledMatch } from '../shared/scheduled-matches.ts';
import { todayInParis } from '../shared/today.ts';
import type { DataSource } from './data-source.ts';
import { loadLiveStatus } from './live-status.ts';
import { supabaseConfig } from './supabase-config.ts';
import type { PlayerCustomization } from '../features/player/customization.ts';
import type {
  MergedPlayer,
  PlayedMatch,
  PlayerPageData,
  BadgeWinView,
  TimelineStepView,
} from '../features/player/player.ts';
import { permanentTeam, type TeamWithColor } from '../shared/identity/team-colors.ts';

/** Une ligne de la vue `leaderboard_view` (migration 20261113000000_leaderboard.sql). */
interface LeaderboardViewRow {
  readonly player_id: string;
  readonly nickname: string;
  readonly archived: boolean;
  readonly dominant_role: Role;
  readonly team_tag: string | null;
  readonly divisions: readonly Division[];
  readonly rating: number;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly tier: Tier;
  readonly games: number;
  readonly winrate: number;
  readonly kda: number | string;
  readonly recent_form: RecentForm;
  readonly previous_rating: number | null;
  readonly editions_played: number;
}

/** Lit la base par l'API de Supabase : en local par défaut, sinon celle des variables. */
export function supabaseSource(config = supabaseConfig()): DataSource {
  const { api, key, organizationSlug } = config;
  // Le site ne fait que lire des vues : l'API REST suffit, sans la bibliothèque
  // complète de Supabase (connexion, stockage, temps réel), trop lourde sur mobile.
  const client = new PostgrestClient(`${api}/rest/v1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  return {
    loadHome: () => loadHome(client, organizationSlug),
    loadLiveStatus: () => loadLiveStatus(config),
    loadLeaderboard: () => loadLeaderboard(client, organizationSlug),
    loadGallery: () => loadGallery(client, organizationSlug),
    loadAlbum: (seasonId) => loadAlbum(client, organizationSlug, seasonId),
    loadAlbumCardChampions: (seasonId, playerIds) =>
      loadAlbumCardChampions(client, seasonId, playerIds),
    loadSeasonReview: (seasonId, playerId) => loadSeasonReview(client, seasonId, playerId),
    loadPlayer: (playerId) => loadPlayer(client, organizationSlug, playerId),
    loadCardDetails: (playerIds) => loadCardDetails(client, playerIds),
    loadEditions: () => loadEditions(client, organizationSlug),
    loadTeam: (teamId) => loadTeam(client, organizationSlug, teamId),
    loadCommentatorSheet: (editionId, teamA, teamB) =>
      loadCommentatorSheet(client, organizationSlug, editionId, [teamA, teamB]),
    loadEdition: (editionId) => loadEdition(client, organizationSlug, editionId),
    loadRegistrations: (editionId) => loadRegistrations(client, organizationSlug, editionId),
    loadRecap: (publicationId) => loadRecap(client, organizationSlug, publicationId),
    loadPatchNotes: () => loadPatchNotes(client, organizationSlug),
    loadFormulaNumber: () => loadFormulaNumber(client, organizationSlug),
  };
}

/** L'organisation que le site affiche (ADR 0008). Toute lecture se limite à elle. */
export async function organizationId(client: PostgrestClient, slug: string): Promise<string> {
  const organization = await client
    .from('organizations')
    .select('id')
    .eq('slug', slug)
    .maybeSingle<{ id: string }>();
  if (organization.error) throw organization.error;
  if (!organization.data) throw new Error(`Organisation « ${slug} » introuvable.`);
  return organization.data.id;
}

/** La saison active, cherchée par le slug de l'organisation ; null s'il n'y en a pas. */
async function findActiveSeason(client: PostgrestClient, slug: string) {
  const season = await client
    .from('seasons')
    .select('id, name, planned_end_date, organizations!inner(slug)')
    .eq('organizations.slug', slug)
    .eq('status', 'open')
    .maybeSingle<{ id: string; name: string; planned_end_date: string | null }>();
  if (season.error) throw season.error;
  return season.data;
}

/** La saison active de l'organisation du site, ses joueurs, et les équipes permanentes. */
async function loadSeasonPlayers<Player>(
  client: PostgrestClient,
  slug: string,
  loadPlayers: (seasonId: string) => Promise<readonly Player[]>,
) {
  // La saison et ses joueurs se lisent en même temps que l'organisation et ses
  // équipes : un aller-retour de moins sur mobile. L'organisation reste vérifiée,
  // pour qu'un slug faux soit une erreur et non une page vide.
  const [{ seasonName, players }, teamColors] = await Promise.all([
    findActiveSeason(client, slug).then(async (season) =>
      season
        ? { seasonName: season.name, players: await loadPlayers(season.id) }
        : { seasonName: null, players: [] },
    ),
    organizationId(client, slug).then((organization) => loadTeamColors(client, organization)),
  ]);
  return { seasonName, players, teamColors };
}

async function loadHome(client: PostgrestClient, slug: string): Promise<HomeData> {
  const organizationPromise = organizationId(client, slug);
  const [editions, season, lastRecap, scheduledMatches] = await Promise.all([
    loadHomeEditions(client, organizationPromise),
    // La saison et le récap ne font que compléter l'accueil : sans eux, les éditions restent.
    loadHomeSeason(client, slug, organizationPromise).catch(() => ({
      ...NO_SEASON,
      seasonUnread: true,
    })),
    loadLastRecap(client, organizationPromise).catch(() => null),
    organizationPromise.then((organization) => loadScheduledMatches(client, organization)),
  ]);
  return { ...editions, ...season, lastRecap, scheduledMatches };
}

type HomeSeason = Pick<HomeData, 'players' | 'plannedEndDate' | 'mostEventMvps' | 'seasonUnread'>;

const NO_SEASON: HomeSeason = {
  players: [],
  plannedEndDate: null,
  mostEventMvps: null,
  seasonUnread: false,
};

async function loadHomeSeason(
  client: PostgrestClient,
  slug: string,
  organizationPromise: Promise<string>,
): Promise<HomeSeason> {
  const season = await findActiveSeason(client, slug);
  if (!season) return NO_SEASON;
  const [players, mostEventMvps] = await Promise.all([
    loadEntries(client, season.id),
    // Un record de moins : sans lui, la saison s'affiche quand même.
    loadMostEventMvps(client, organizationPromise, season.id).catch(() => null),
  ]);
  return {
    players,
    plannedEndDate: season.planned_end_date,
    mostEventMvps,
    seasonUnread: false,
  };
}

/** Le roi des MVP, lu là où l'album le lit : les deux pages nomment le même joueur. */
async function loadMostEventMvps(
  client: PostgrestClient,
  organizationPromise: Promise<string>,
  seasonId: string,
): Promise<HomeData['mostEventMvps']> {
  const { rewards, winners } = await loadRewards(client, await organizationPromise, seasonId);
  const reward = rewards.find((row) => row.kind === 'mostEventMvps');
  const winner = reward && winners.get(reward.playerId);
  return winner ? { playerId: reward.playerId, ...winner, titles: reward.titles } : null;
}

async function loadHomeEditions(
  client: PostgrestClient,
  organizationPromise: Promise<string>,
): Promise<Pick<HomeData, 'editions' | 'playedEditions' | 'league' | 'leagueUnread'>> {
  const organization = await organizationPromise;
  const rows = await client
    .from('edition_page_view')
    // Pas de colonnes nommées : une seule absente de la base en ligne ferait échouer la lecture.
    .select('*')
    .eq('organization_id', organization)
    .overrideTypes<EditionPageRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  // Une saison ouverte est la saison active (glossaire).
  const inSeason = rows.data.filter((row) => row.season_status === 'open');
  // Un module de plus : sans lui, l'accueil s'affiche quand même.
  const league = await loadOngoingLeague(client, organization, inSeason.map(toHeader))
    .then((found) => ({ league: found, leagueUnread: false }))
    .catch(() => ({ league: null, leagueUnread: true }));
  return {
    editions: rows.data.map(toHeader),
    playedEditions: inSeason
      .filter((row) => row.match_count > 0)
      .map((row) => ({ matchCount: row.match_count })),
    ...league,
  };
}

/** La ligue en cours, ses matchs publiés et les équipes ; null s'il n'y en a pas. */
async function loadOngoingLeague(
  client: PostgrestClient,
  organization: string,
  editions: HomeData['editions'],
): Promise<HomeData['league']> {
  const edition = followedLeague(editions, todayInParis());
  if (edition === null) return null;
  const [rows, teamColors] = await Promise.all([
    rowsOf(client, 'edition_matches_view', organization, edition.editionId, toMatchPlayer),
    loadTeamColors(client, organization),
  ]);
  return { edition, matches: toMatches(rows), teamColors };
}

/**
 * Le récap de la dernière publication (glossaire) : la plus récente dont il
 * reste un match. Les droits cachent celles d'une édition archivée (ADR 0035).
 */
async function loadLastRecap(
  client: PostgrestClient,
  organizationPromise: Promise<string>,
): Promise<HomeRecap | null> {
  const organization = await organizationPromise;
  const last = await client
    .from('recap_view')
    .select('*')
    .eq('organization_id', organization)
    .eq('emptied', false)
    // Le même ordre que le domaine (`publicationsInOrder`), de la plus récente à la plus ancienne.
    .order('published_at', { ascending: false })
    .order('publication_id', { ascending: false })
    .limit(1)
    .maybeSingle<RecapViewRow>();
  if (last.error) throw last.error;
  if (!last.data) return null;

  const row = last.data;
  const [risers, newcomers, final, eventMvpRole] = await Promise.all([
    loadRisers(client, organization, row.publication_id),
    loadNewcomers(client, organization, row.publication_id),
    // Le score et le rôle précisent le récap : sans eux, il s'affiche quand même.
    row.winner_team === null
      ? null
      : loadFinalScore(client, organization, row.edition_id).catch(() => null),
    row.event_mvp_player_id === null
      ? null
      : loadRoleIn(client, organization, row.edition_id, row.event_mvp_player_id).catch(() => null),
  ]);
  return { ...toRecap(row, risers, newcomers), final, eventMvpRole };
}

/** Le score de la finale d'une édition ; null s'il ne se compte pas. */
async function loadFinalScore(client: PostgrestClient, organization: string, editionId: string) {
  const rows = await client
    .from('edition_matches_view')
    .select('*')
    .eq('organization_id', organization)
    .eq('edition_id', editionId)
    .eq('is_final', true)
    .overrideTypes<MatchViewRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  return finalScore(toMatches(rows.data.map(toMatchPlayer)));
}

/** Le rôle d'un joueur dans une édition ; null s'il n'est pas à son classement. */
async function loadRoleIn(
  client: PostgrestClient,
  organization: string,
  editionId: string,
  playerId: string,
): Promise<Role | null> {
  const row = await client
    .from('edition_standings_view')
    .select('*')
    .eq('organization_id', organization)
    .eq('edition_id', editionId)
    .eq('player_id', playerId)
    .maybeSingle<StandingViewRow>();
  if (row.error) throw row.error;
  return row.data?.role ?? null;
}

async function loadLeaderboard(client: PostgrestClient, slug: string): Promise<LeaderboardData> {
  const { players, ...season } = await loadSeasonPlayers(client, slug, (seasonId) =>
    loadEntries(client, seasonId),
  );
  return { ...season, entries: players };
}

/** Les joueurs d'une saison, avec leur note. */
async function loadEntries(
  client: PostgrestClient,
  seasonId: string,
): Promise<readonly LeaderboardEntry[]> {
  const rows = await client
    .from('leaderboard_view')
    .select('*')
    .eq('season_id', seasonId)
    .overrideTypes<LeaderboardViewRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  return rows.data.map(toEntry);
}

/** Une ligne de la vue `gallery_view` (migration 20261223040000_gallery.sql). */
interface GalleryViewRow extends LeaderboardViewRow {
  readonly aliases: readonly string[];
}

async function loadGallery(client: PostgrestClient, slug: string): Promise<GalleryData> {
  return loadSeasonPlayers(client, slug, async (seasonId) => {
    const rows = await client
      .from('gallery_view')
      .select('*')
      .eq('season_id', seasonId)
      .overrideTypes<GalleryViewRow[], { merge: false }>();
    if (rows.error) throw rows.error;
    return rows.data.map((row) => ({ ...toEntry(row), aliases: row.aliases }));
  });
}

interface SeasonRow {
  readonly id: string;
  readonly name: string;
  readonly year: number;
  readonly status: 'open' | 'closed';
  readonly start_date?: string | null;
  /** Peut manquer à la base en ligne. */
  readonly planned_end_date?: string | null;
}

/** Une ligne de la table `season_rewards` (migration 20261224190000_season_rewards.sql). */
type SeasonRewardRow = { readonly player_id: string } & (
  | { readonly kind: 'seasonChampion' | 'breakthrough' }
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

async function loadAlbum(
  client: PostgrestClient,
  slug: string,
  seasonId: string | null,
): Promise<AlbumData> {
  const organization = await organizationId(client, slug);
  const rows = await client
    .from('seasons')
    .select('*')
    .eq('organization_id', organization)
    .overrideTypes<SeasonRow[], { merge: false }>();
  if (rows.error) throw rows.error;

  const seasons = rows.data.toSorted(compareLatestSeasonFirst).map(toAlbumSeason);
  const season = seasonId === null ? seasons[0] : seasons.find((s) => s.seasonId === seasonId);
  if (!season) {
    return { seasons, season: null, players: [], rewards: [], winners: new Map() };
  }

  const [players, rewards] = await Promise.all([
    loadEntries(client, season.seasonId),
    // Sans elles, l'album garde ses cartes. C'est aussi ce qui arrive tant que la base en
    // ligne n'a pas la table.
    loadRewards(client, organization, season.seasonId).catch(() => null),
  ]);
  return {
    seasons,
    season,
    players,
    rewards: rewards?.rewards ?? null,
    winners: rewards?.winners ?? new Map(),
  };
}

/**
 * La saison en cours d'abord, puis de la plus récente à la plus ancienne : par année, par
 * date de début (facultative), et par nom (« Saison 10 » après « Saison 9 »).
 */
const compareLatestSeasonFirst = (a: SeasonRow, b: SeasonRow): number =>
  Number(b.status === 'open') - Number(a.status === 'open') ||
  b.year - a.year ||
  (b.start_date ?? '').localeCompare(a.start_date ?? '') ||
  b.name.localeCompare(a.name, 'fr', { numeric: true });

const toAlbumSeason = (row: SeasonRow): AlbumSeason => ({
  seasonId: row.id,
  name: row.name,
  closed: row.status === 'closed',
  plannedEndDate: row.planned_end_date ?? null,
});

/** Les récompenses d'une saison, dans l'ordre de l'album, et leurs gagnants. */
async function loadRewards(
  client: PostgrestClient,
  organization: string,
  seasonId: string,
): Promise<{
  readonly rewards: readonly AlbumReward[];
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
function toReward(row: SeasonRewardRow): AlbumReward {
  const playerId = row.player_id;
  switch (row.kind) {
    case 'seasonChampion':
    case 'breakthrough':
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

/**
 * Les champions les plus joués de ces joueurs dans une saison, close ou non : comptés à chaque
 * lecture sur ses matchs publiés, donc à jour après une correction.
 */
async function loadAlbumCardChampions(
  client: PostgrestClient,
  seasonId: string,
  playerIds: readonly string[],
): Promise<ReadonlyMap<string, readonly string[]>> {
  if (playerIds.length === 0) return new Map();
  const played = await client
    .from('player_matches_view')
    .select('player_id, champion, result, kills, deaths, assists')
    .eq('season_id', seasonId)
    .in('player_id', playerIds)
    .overrideTypes<
      (Pick<PlayerMatchViewRow, 'champion' | 'result' | 'kills' | 'deaths' | 'assists'> & {
        player_id: string;
      })[],
      { merge: false }
    >();
  if (played.error) throw played.error;
  const rows = played.data.map((row) => ({ ...row, champion: championName(row.champion) }));
  const byPlayer = Map.groupBy(rows, (row) => row.player_id);
  return new Map(playerIds.map((id) => [id, cardChampions(byPlayer.get(id) ?? [])]));
}

/** Une ligne de la table `season_reviews` (migration 20261226120000_season_reviews.sql). */
interface SeasonReviewRow {
  readonly start_rating: number | null;
  readonly best_edition: { readonly name: string } | null;
  readonly best_edition_gain: number | null;
  readonly rank: number | null;
  readonly ranked_players: number | null;
  readonly event_mvp_titles: number;
}

async function loadSeasonReview(
  client: PostgrestClient,
  seasonId: string,
  playerId: string,
): Promise<PlayerSeasonReview | null> {
  const { data: row, error } = await client
    .from('season_reviews')
    .select(
      'start_rating, best_edition_gain, rank, ranked_players, event_mvp_titles, best_edition:editions(name)',
    )
    .eq('season_id', seasonId)
    .eq('player_id', playerId)
    .maybeSingle<SeasonReviewRow>();
  if (error) throw error;
  if (row === null) return null;

  const { best_edition: edition, best_edition_gain: gain, rank, ranked_players: total } = row;
  return {
    startRating: row.start_rating,
    bestEdition: edition && gain !== null ? { name: edition.name, gain } : null,
    position: rank !== null && total !== null ? { rank, rankedPlayers: total } : null,
    eventMvpTitles: row.event_mvp_titles,
  };
}

function toEntry(row: LeaderboardViewRow): LeaderboardEntry {
  return {
    playerId: row.player_id,
    nickname: row.nickname,
    archived: row.archived,
    role: row.dominant_role,
    teamTag: row.team_tag,
    divisions: row.divisions,
    rating: row.rating,
    impact: row.impact,
    consistency: row.consistency,
    clutch: row.clutch,
    tier: row.tier,
    games: row.games,
    winrate: row.winrate,
    // Postgres renvoie les nombres décimaux sous forme de texte.
    kda: Number(row.kda),
    recentForm: row.recent_form,
    editionsPlayed: row.editions_played,
    ...(row.previous_rating !== null && { previousRating: row.previous_rating }),
  };
}

/** Une ligne de la vue `player_profile_view` (migration 20261114000000_player_profile.sql). */
interface PlayerProfileViewRow {
  readonly player_id: string;
  readonly nickname: string;
  readonly team_tag: string | null;
  readonly team_name: string | null;
  readonly season_id: string | null;
  readonly season_name: string | null;
  readonly dominant_role: Role | null;
  readonly rating: number | null;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly tier: Tier;
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly winrate: number;
  readonly kda: number | string;
  readonly recent_form: RecentForm;
  readonly previous_rating: number | null;
  readonly editions_played: number;
  readonly top_champions: readonly string[];
  readonly breakdown: RatingBreakdown | null;
}

/** Une ligne de la vue `player_matches_view`. */
interface PlayerMatchViewRow {
  readonly match_id: string;
  readonly edition_id: string;
  readonly edition_name: string;
  readonly edition_date: string;
  readonly season_id: string | null;
  readonly match_number: number;
  readonly matchday: number | null;
  readonly role: Role;
  readonly champion: string;
  readonly result: PlayedMatch['result'];
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
}

/** Le titre et le fond enregistrés, tels que la base les garde. */
export interface LookRow {
  readonly title: string | null;
  readonly background: string | null;
}

/** La v1 écrivait « default » quand le joueur n'avait pas choisi de fond. */
export const toLook = ({ title, background }: LookRow): StoredLook => ({
  title,
  background: background === 'default' ? null : background,
});

/** Une ligne de la vue `player_card_view` (migration 20261224150000_card_customization.sql). */
interface PlayerCardViewRow extends LookRow {
  readonly main_riot_id: string | null;
  readonly games: number;
  readonly wins: number;
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
  readonly roles: readonly Role[];
  readonly teams: readonly string[];
  readonly event_mvps: number;
  /** Sa note de la saison active ; null s'il n'y a pas joué. */
  readonly rating: number | null;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
}

/** Une ligne de la vue `player_timeline_view` (migration 20261224180000_player_timeline.sql). */
interface PlayerTimelineViewRow {
  readonly season_id: string;
  readonly publication_id: string;
  readonly published_at: string;
  readonly edition_name: string;
  readonly rating_before: number | null;
  readonly rating: number;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly tier: Tier;
  readonly dominant_role: Role;
  readonly games: number;
  readonly editions_played: number;
  readonly top_champions: readonly string[];
}

const toStep = (row: PlayerTimelineViewRow): TimelineStepView => ({
  publicationId: row.publication_id,
  publishedAt: row.published_at,
  editionName: row.edition_name,
  ratingBefore: row.rating_before,
  rating: row.rating,
  impact: row.impact,
  consistency: row.consistency,
  clutch: row.clutch,
  tier: row.tier,
  role: row.dominant_role,
  games: row.games,
  editionsPlayed: row.editions_played,
  topChampions: row.top_champions,
});

const toCustomization = (row: PlayerCardViewRow): PlayerCustomization => ({
  look: toLook(row),
  mainRiotId: row.main_riot_id,
  career: {
    games: row.games,
    wins: row.wins,
    kills: row.kills,
    deaths: row.deaths,
    assists: row.assists,
    roles: row.roles,
    teams: row.teams,
    eventMvps: row.event_mvps,
    seasonRating:
      row.rating === null
        ? null
        : {
            rating: row.rating,
            impact: row.impact,
            consistency: row.consistency,
            clutch: row.clutch,
          },
  },
});

// Un identifiant (joueur, édition, publication) est un UUID : une adresse mal formée ne va pas jusqu'à la base.
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
}

/** Une édition à venir ne donne encore rien : le recalcul compte déjà ses participants (ADR 0061). */
const isAlreadyWon = (row: PlayerBadgeViewRow): boolean =>
  editionStatus(
    {
      type: row.edition_type,
      date: row.edition_date,
      closedAt: row.closed_at,
      // La vue ne dit pas la saison. Seul « à venir » compte ici, et la saison n'y changerait que
      // les éditions à la date future : leurs badges attendent le jour dit (ADR 0069).
      seasonClosed: false,
      hasPublishedResults: row.has_published_results,
      hasPublishedFinal: row.has_published_final,
    },
    todayInParis(),
  ) !== 'upcoming';

const toBadgeWin = (row: PlayerBadgeViewRow): BadgeWinView => ({
  kind: row.kind,
  count: row.count,
  editionId: row.edition_id,
  editionName: row.edition_name,
  editionDate: row.edition_date,
});

async function loadPlayer(
  client: PostgrestClient,
  slug: string,
  playerId: string,
): Promise<PlayerPageData | MergedPlayer | null> {
  if (!UUID.test(playerId)) return null;
  const organization = await organizationId(client, slug);
  // Profil et matchs en même temps : les matchs ne servent à rien sans profil,
  // mais les attendre l'un après l'autre coûte un aller-retour sur mobile.
  const [profile, matches, card, timeline, badges, teamColors] = await Promise.all([
    client
      .from('player_profile_view')
      .select('*')
      .eq('organization_id', organization)
      .eq('player_id', playerId)
      // Un joueur archivé est masqué des pages publiques (glossaire).
      .eq('archived', false)
      .maybeSingle<PlayerProfileViewRow>(),
    client
      .from('player_matches_view')
      .select(
        'match_id, edition_id, edition_name, edition_date, season_id, match_number, matchday, role, champion, result, kills, deaths, assists',
      )
      .eq('organization_id', organization)
      .eq('player_id', playerId)
      .overrideTypes<PlayerMatchViewRow[], { merge: false }>(),
    client
      .from('player_card_view')
      .select('*')
      .eq('organization_id', organization)
      .eq('player_id', playerId)
      .maybeSingle<PlayerCardViewRow>(),
    client
      .from('player_timeline_view')
      .select('*')
      .eq('organization_id', organization)
      .eq('player_id', playerId)
      .order('published_at')
      .order('publication_id')
      .overrideTypes<PlayerTimelineViewRow[], { merge: false }>(),
    client
      .from('player_badges_view')
      .select('*')
      .eq('organization_id', organization)
      .eq('player_id', playerId)
      .overrideTypes<PlayerBadgeViewRow[], { merge: false }>(),
    loadTeamColors(client, organization),
  ]);
  if (profile.error) throw profile.error;
  if (!profile.data) return mergedInto(client, organization, playerId);
  if (matches.error) throw matches.error;

  const row = profile.data;
  const team = permanentTeam(teamColors, row.team_tag ?? '');
  return {
    // Sans elle, la page reste entière : la carte garde l'allure de son palier. C'est
    // aussi ce qui arrive tant que la base en ligne n'a pas la vue (ticket #38).
    ...(card.data && { customization: toCustomization(card.data) }),
    // De même pour la frise : sans elle, son onglet ne paraît pas (ADR 0056).
    ...(timeline.data && {
      timeline: timeline.data.filter((step) => step.season_id === row.season_id).map(toStep),
    }),
    ...(badges.data && { badges: badges.data.filter(isAlreadyWon).map(toBadgeWin) }),
    profile: {
      playerId: row.player_id,
      nickname: row.nickname,
      teamTag: row.team_tag,
      teamName: row.team_name,
      teamId: team?.id ?? null,
      teamColor: team?.color ?? null,
      seasonId: row.season_id,
      seasonName: row.season_name,
      season:
        row.rating === null || row.dominant_role === null || row.breakdown === null
          ? null
          : {
              role: row.dominant_role,
              rating: row.rating,
              impact: row.impact,
              consistency: row.consistency,
              clutch: row.clutch,
              tier: row.tier,
              games: row.games,
              wins: row.wins,
              losses: row.losses,
              winrate: row.winrate,
              kda: Number(row.kda),
              recentForm: row.recent_form,
              previousRating: row.previous_rating,
              editionsPlayed: row.editions_played,
              topChampions: row.top_champions,
              breakdown: row.breakdown,
            },
    },
    matches: matches.data.map((m) => ({
      matchId: m.match_id,
      editionId: m.edition_id,
      editionName: m.edition_name,
      editionDate: m.edition_date,
      matchNumber: m.match_number,
      matchday: m.matchday,
      seasonScope: seasonScope(m.season_id, row.season_id),
      role: m.role,
      champion: championName(m.champion),
      result: m.result,
      kills: m.kills,
      deaths: m.deaths,
      assists: m.assists,
    })),
  };
}

/**
 * Les champions, le titre et le fond de quelques cartes, lus là où le profil les lit : les mêmes
 * champions, et la même règle du domaine sur les choix. Les identifiants viennent d'une page déjà
 * limitée à l'organisation du site.
 */
async function loadCardDetails(
  client: PostgrestClient,
  playerIds: readonly string[],
): Promise<ReadonlyMap<string, CardDetails>> {
  if (playerIds.length === 0) return new Map();
  const [profiles, cards] = await Promise.all([
    client
      .from('player_profile_view')
      .select('player_id, top_champions')
      .in('player_id', playerIds)
      .overrideTypes<
        Pick<PlayerProfileViewRow, 'player_id' | 'top_champions'>[],
        { merge: false }
      >(),
    client
      .from('player_card_view')
      .select('*')
      .in('player_id', playerIds)
      .overrideTypes<(PlayerCardViewRow & { player_id: string })[], { merge: false }>(),
  ]);
  const champions = new Map(profiles.data?.map((row) => [row.player_id, row.top_champions]));
  const looks = new Map(
    cards.data?.map((row) => {
      const { look, career } = toCustomization(row);
      return [row.player_id, shownCustomization(look, career)];
    }),
  );
  return new Map(
    playerIds.map((id) => [id, { champions: champions.get(id) ?? [], ...looks.get(id) }]),
  );
}

/** Le profil n'existe plus si le joueur a été fusionné : on cherche le joueur conservé. */
async function mergedInto(
  client: PostgrestClient,
  organization: string,
  playerId: string,
): Promise<MergedPlayer | null> {
  const player = await client
    .from('players')
    .select('merged_into')
    .eq('organization_id', organization)
    .eq('id', playerId)
    .maybeSingle<{ merged_into: string | null }>();
  if (player.error) throw player.error;
  return player.data?.merged_into ? { mergedInto: player.data.merged_into } : null;
}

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

async function loadEditions(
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

/**
 * Lit une vue entière d'une édition, en remplaçant chaque ligne par sa forme
 * dans le site. `toItem` porte le type de la ligne qu'il attend.
 */
async function rowsOf<T>(
  client: PostgrestClient,
  view: string,
  organization: string,
  editionId: string,
  toItem: (row: never) => T,
): Promise<T[]> {
  const result = await client
    .from(view)
    .select('*')
    .eq('organization_id', organization)
    .eq('edition_id', editionId);
  if (result.error) throw result.error;
  return result.data.map((row) => toItem(row as never));
}

async function loadEdition(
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

interface TeamRow {
  readonly tag: string;
  readonly name: string;
  readonly color: string | null;
  readonly divisions: TeamPageData['divisions'];
  readonly archived_at: string | null;
}

/** Une ligne de la vue `scheduled_matches_view` (migration 20261226100000_scheduled_matches.sql). */
export interface ScheduledMatchRow {
  readonly scheduled_match_id: string;
  readonly edition_id: string;
  readonly matchday: number;
  readonly starts_at: string;
  readonly team_a_id: string;
  readonly team_a_tag: string;
  readonly team_a_name: string;
  readonly team_b_id: string;
  readonly team_b_tag: string;
  readonly team_b_name: string;
  readonly played: boolean;
  /** Absentes tant que la base n'a pas la migration 20261227100000 (ADR 0064) : il reste à jouer. */
  readonly cancelled?: boolean;
  readonly forfeit_team_id?: string | null;
}

export const toScheduledMatch = (row: ScheduledMatchRow): ScheduledMatch => ({
  scheduledMatchId: row.scheduled_match_id,
  editionId: row.edition_id,
  matchday: row.matchday,
  startsAt: new Date(row.starts_at).toISOString(),
  teams: [
    { id: row.team_a_id, tag: row.team_a_tag, name: row.team_a_name },
    { id: row.team_b_id, tag: row.team_b_tag, name: row.team_b_name },
  ],
  ruling: toRuling(row),
});

function toRuling({
  cancelled = false,
  forfeit_team_id: teamId = null,
}: ScheduledMatchRow): ScheduledMatch['ruling'] {
  if (cancelled) return { kind: 'cancelled' };
  return teamId === null ? null : { kind: 'forfeit', teamId };
}

/**
 * Les matchs à venir qu'aucun match publié n'a joués, d'une édition ou de toutes. Aucun si la
 * lecture échoue : ils complètent la page, et le classement de ligue se passe de ses forfaits.
 * C'est aussi ce qui arrive tant que la base en ligne n'a pas la vue (ticket #38).
 */
async function loadScheduledMatches(
  client: PostgrestClient,
  organization: string,
  editionId?: string,
): Promise<readonly ScheduledMatch[]> {
  const all = client
    .from('scheduled_matches_view')
    .select('*')
    .eq('organization_id', organization)
    .eq('played', false);
  const rows = await (
    editionId === undefined ? all : all.eq('edition_id', editionId)
  ).overrideTypes<ScheduledMatchRow[], { merge: false }>();
  return rows.error ? [] : rows.data.map(toScheduledMatch);
}

/** Une ligne de la vue `team_matches_view` (migration 20261224170000_team_page.sql). */
interface TeamMatchViewRow {
  readonly match_id: string;
  readonly match_number: number;
  readonly matchday: number | null;
  readonly is_final: boolean;
  readonly winner_team: string;
  readonly mvp_nickname: string | null;
  readonly edition_id: string;
  readonly edition_name: string;
  readonly edition_date: string;
  readonly season_id: string | null;
  readonly team_a: string;
  readonly team_b: string;
  readonly won: boolean;
}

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

async function loadTeam(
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

async function loadCommentatorSheet(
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
  const [[edition], teams, stints, matches, entries, scheduled] = await Promise.all([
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
      // Sans la vue, la page reste entière et dit que les confrontations manquent.
      matches: (matches.data ?? [])
        .filter((match) => match.team_id === teamId)
        .map((match) => ({
          matchId: match.match_id,
          matchNumber: match.match_number,
          matchday: match.matchday,
          isFinal: match.is_final,
          editionId: match.edition_id,
          editionName: match.edition_name,
          editionDate: match.edition_date,
          won: match.won,
        })),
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
    matchesUnread: matches.error !== null,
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

/**
 * Les équipes et leur couleur, archivées comprises : leurs anciens matchs restent.
 * Aucune si la lecture échoue : les écus restent neutres, et le classement de ligue ne
 * montre que les équipes qui ont joué. C'est aussi ce qui arrive
 * tant que la base en ligne n'a pas la colonne (ticket #38).
 */
async function loadTeamColors(
  client: PostgrestClient,
  organization: string,
): Promise<readonly TeamWithColor[]> {
  const teams = await client
    .from('teams')
    .select('id, tag, name, color, divisions, archived_at')
    .eq('organization_id', organization)
    .overrideTypes<
      (Omit<TeamWithColor, 'archived'> & { archived_at: string | null })[],
      { merge: false }
    >();
  if (teams.error) return [];
  return teams.data.map(({ archived_at: archivedAt, ...team }) => ({
    ...team,
    archived: archivedAt !== null,
  }));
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

/** Le code de l'API pour une vue que la base n'a pas. */
export const UNKNOWN_VIEW = 'PGRST205';

async function loadRegistrations(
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

interface EditionPageRow {
  readonly edition_id: string;
  readonly name: string;
  readonly type: EditionHeader['type'];
  readonly date: string;
  readonly location: string | null;
  readonly description: string | null;
  readonly url: string | null;
  readonly arrakis_won: boolean | null;
  readonly season_id: string | null;
  readonly event_mvp_nickname: string | null;
  // Absentes tant que la base en ligne n'a pas reçu la migration du statut :
  // le site déployé ne doit pas devancer la base (ticket #38).
  readonly closed_at?: string | null;
  readonly match_count: number;
  readonly has_final?: boolean;
  // Absentes, elles, tant que la base n'a pas la migration des champs d'affichage (ticket #80).
  readonly banner_pattern?: BannerPattern | null;
  readonly subtitle?: string | null;
  readonly streamed?: boolean;
  readonly capacity?: number | null;
  // Absente tant que la base n'a pas la migration des inscriptions (ticket #53).
  readonly season_status?: 'open' | 'closed' | null;
  // Absente tant que la base n'a pas la migration du barème (ticket #109).
  readonly scoring?: unknown;
  // Absente tant que la base n'a pas la migration de l'heure de début (ticket #227).
  readonly start_time?: string | null;
}

/** L'heure que la base écrit « 20:30:00 », sans ses secondes ; null si elle manque. */
export const toStartTime = (time: string | null | undefined): string | null =>
  time?.slice(0, 5) ?? null;

const toHeader = (r: EditionPageRow): EditionHeader => ({
  editionId: r.edition_id,
  name: r.name,
  type: r.type,
  date: r.date,
  startTime: toStartTime(r.start_time),
  subtitle: r.subtitle ?? null,
  location: r.location,
  description: r.description,
  url: r.url,
  bannerPattern: r.banner_pattern ?? null,
  streamed: r.streamed ?? false,
  capacity: r.capacity ?? null,
  seasonClosed: r.season_status === 'closed',
  arrakisWon: r.arrakis_won,
  eventMvp: r.event_mvp_nickname,
  closedAt: r.closed_at ?? null,
  // Le public ne voit que les matchs publiés : les droits cachent les brouillons (ADR 0028).
  hasPublishedResults: r.match_count > 0,
  hasPublishedFinal: r.has_final ?? false,
  // Sans la colonne, on ignore si l'édition a son propre barème : on n'annonce pas l'officiel.
  // Mal formé, il vaut l'officiel, comme dans le calcul des points.
  scoring: r.scoring === undefined ? null : (parseScoring(r.scoring) ?? OFFICIAL_SCORING),
});

interface StandingViewRow {
  readonly player_id: string;
  readonly nickname: string;
  readonly rank: number;
  readonly team: string;
  readonly role: StandingRow['role'];
  readonly champion: string;
  readonly wins: number;
  readonly losses: number;
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
  readonly is_event_mvp: boolean;
  readonly result_points: number;
  readonly stat_points: number;
  readonly mvp_points: number;
  readonly points: number;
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

interface MatchViewRow {
  readonly match_id: string;
  readonly match_number: number;
  readonly matchday: number | null;
  readonly is_final: boolean;
  readonly duration_seconds: number;
  readonly winner_team: string;
  readonly mvp_nickname: string | null;
  readonly line: number;
  readonly side: 'A' | 'B';
  readonly player_id: string;
  readonly nickname: string;
  readonly team: string;
  readonly role: MatchPlayerRow['role'];
  readonly champion: string;
  readonly result: MatchPlayerRow['result'];
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
}

const toMatchPlayer = (r: MatchViewRow): MatchPlayerRow => ({
  matchId: r.match_id,
  matchNumber: r.match_number,
  matchday: r.matchday,
  isFinal: r.is_final,
  durationSeconds: r.duration_seconds,
  winnerTeam: r.winner_team,
  mvp: r.mvp_nickname,
  line: r.line,
  side: r.side,
  playerId: r.player_id,
  nickname: r.nickname,
  team: r.team,
  role: r.role,
  champion: championName(r.champion),
  result: r.result,
  kills: r.kills,
  deaths: r.deaths,
  assists: r.assists,
});

interface ParticipantRow {
  readonly player_id: string;
  readonly nickname: string;
}

/** Une ligne de la vue `recap_view` (migration 20261223000000_recaps.sql). */
interface RecapViewRow {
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
  readonly player_id: string;
  readonly nickname: string;
  readonly rating_before: number;
  readonly rating_after: number;
  readonly tier: Tier;
  readonly tier_up: boolean;
}

const toRiser = (r: RecapRiserViewRow) => ({
  playerId: r.player_id,
  nickname: r.nickname,
  ratingBefore: r.rating_before,
  ratingAfter: r.rating_after,
  tier: r.tier,
  tierUp: r.tier_up,
});

/** Ceux qui montent avec une publication, dans l'ordre du récap. */
async function loadRisers(client: PostgrestClient, organization: string, publicationId: string) {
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
async function loadNewcomers(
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

async function loadRecap(
  client: PostgrestClient,
  slug: string,
  publicationId: string,
): Promise<RecapData | null> {
  if (!UUID.test(publicationId)) return null;
  const organization = await organizationId(client, slug);
  const [recap, risers, newcomers] = await Promise.all([
    client
      .from('recap_view')
      .select('*')
      .eq('organization_id', organization)
      .eq('publication_id', publicationId)
      .maybeSingle<RecapViewRow>(),
    loadRisers(client, organization, publicationId),
    loadNewcomers(client, organization, publicationId),
  ]);
  if (recap.error) throw recap.error;
  return recap.data && toRecap(recap.data, risers, newcomers);
}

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
  emptied: row.emptied === true,
});

/** Une ligne de la vue `patch_notes_view` (migration 20261225100000_patch_notes.sql). */
interface PatchNoteViewRow {
  readonly patch_note_id: string;
  readonly formula_number: number;
  readonly published_at: string;
  readonly season_id: string | null;
  readonly title: string;
  readonly reason: string;
  readonly change_before: string;
  readonly change_after: string;
}

/** Une ligne de la table `patch_note_shifts`. */
interface PatchNoteShiftRow {
  readonly player_id: string;
  readonly dominant_role: Role;
  readonly rating_before: number | null;
  readonly rating_after: number | null;
  readonly tier_before: Tier | null;
  readonly tier_after: Tier | null;
}

type ShiftPlayerRow = Pick<PlayerProfileViewRow, 'player_id' | 'nickname' | 'team_tag'> & {
  readonly archived: boolean;
};

async function loadPatchNotes(
  client: PostgrestClient,
  slug: string,
): Promise<readonly PublishedPatchNote[]> {
  const organization = await organizationId(client, slug);
  const notes = await client
    .from('patch_notes_view')
    .select('*')
    .eq('organization_id', organization)
    .order('formula_number', { ascending: false })
    .overrideTypes<PatchNoteViewRow[], { merge: false }>();
  // Le site déployé ne doit pas devancer la base (ticket #38) : sans la vue, aucune note.
  if (notes.error?.code === UNKNOWN_VIEW) return [];
  if (notes.error) throw notes.error;
  if (notes.data.length === 0) return [];

  const [players, shifts] = await Promise.all([
    loadShiftPlayers(client, organization),
    // Une lecture par note de patch : ensemble, elles dépasseraient les 1000 lignes de l'API.
    Promise.all(notes.data.map((note) => loadShifts(client, organization, note.patch_note_id))),
  ]);
  return notes.data.map((note, i) => ({
    patchNoteId: note.patch_note_id,
    formulaNumber: note.formula_number,
    publishedAt: note.published_at,
    title: note.title,
    reason: note.reason,
    changeBefore: note.change_before,
    changeAfter: note.change_after,
    betweenSeasons: note.season_id === null,
    shifts: toPlayerShifts(shifts[i] ?? [], players),
  }));
}

/** L'avant/après avec les pseudos et les équipes ; un joueur masqué n'y est pas. */
export const toPlayerShifts = (
  shifts: readonly RatingShift[],
  players: ReadonlyMap<string, ShiftPlayerRow>,
): PlayerShift[] =>
  shifts.flatMap((shift) => {
    const player = players.get(shift.playerId);
    if (player === undefined) return [];
    return { ...shift, nickname: player.nickname, teamTag: player.team_tag };
  });

/** Le pseudo et l'équipe de chacun ; un joueur archivé est masqué des pages publiques. */
export async function loadShiftPlayers(
  client: PostgrestClient,
  organization: string,
): Promise<ReadonlyMap<string, ShiftPlayerRow>> {
  const rows = await client
    .from('player_profile_view')
    .select('player_id, nickname, archived, team_tag')
    .eq('organization_id', organization)
    .overrideTypes<ShiftPlayerRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  return new Map(rows.data.filter((row) => !row.archived).map((row) => [row.player_id, row]));
}

async function loadShifts(
  client: PostgrestClient,
  organization: string,
  patchNoteId: string,
): Promise<RatingShift[]> {
  const rows = await client
    .from('patch_note_shifts')
    .select('*')
    .eq('organization_id', organization)
    .eq('patch_note_id', patchNoteId)
    .overrideTypes<PatchNoteShiftRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  return rows.data.map((row) => ({
    playerId: row.player_id,
    dominantRole: row.dominant_role,
    ratingBefore: row.rating_before,
    ratingAfter: row.rating_after,
    tierBefore: row.tier_before,
    tierAfter: row.tier_after,
  }));
}

async function loadFormulaNumber(client: PostgrestClient, slug: string): Promise<number> {
  const latest = await client
    .from('patch_notes_view')
    .select('formula_number')
    .eq('organization_id', await organizationId(client, slug))
    .order('formula_number', { ascending: false })
    .limit(1)
    .overrideTypes<{ formula_number: number }[], { merge: false }>();
  if (latest.error && latest.error.code !== UNKNOWN_VIEW) throw latest.error;
  return latest.data?.[0]?.formula_number ?? 0;
}
