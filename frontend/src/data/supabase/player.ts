import {
  cardChampions,
  championName,
  isExternal,
  playerTitles,
  seasonPosition,
  shownBadges,
  shownCustomization,
  type LineupLine,
  type Role,
  type RolePeer,
  type Tier,
} from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { CardDetails } from '../../shared/components/PlayerCard.tsx';
import type { PlayerCustomization } from '../../features/player/customization.ts';
import type {
  MergedPlayer,
  PlayedMatch,
  PlayerPageData,
  PlayerStory,
  SeasonRanking,
  SeasonRatingView,
  TimelineStepView,
} from '../../features/player/player.ts';
import { permanentTeam } from '../../shared/identity/team-colors.ts';
import { allRows, organizationId, UUID } from './common/api.ts';
import { loadBadgeWins, loadBadgeWinsOf } from './common/badges.ts';
import type { MatchViewRow } from './common/editions.ts';
import {
  toLook,
  type LookRow,
  type PlayerMatchViewRow,
  type PlayerProfileViewRow,
  type SeasonRatingRow,
} from './common/players.ts';
import { loadHiddenPlayerIds } from './common/hidden-players.ts';
import { loadEntries } from './common/leaderboard.ts';
import { loadSeasons } from './common/seasons.ts';
import { loadTeamColors } from './common/teams.ts';

/** Une ligne de la vue `player_card_view` (migration 20261224150000_card_customization.sql). */
interface PlayerCardViewRow extends LookRow {
  readonly main_riot_id: string | null;
  /** Absents avant la migration 20261230000000_card_badges.sql. */
  readonly selected_badges?: readonly string[];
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
  readonly tier: Tier;
}

const toStep = (row: PlayerTimelineViewRow): TimelineStepView => ({
  seasonId: row.season_id,
  publicationId: row.publication_id,
  publishedAt: row.published_at,
  editionName: row.edition_name,
  ratingBefore: row.rating_before,
  rating: row.rating,
  tier: row.tier,
});

const toCustomization = (row: PlayerCardViewRow): PlayerCustomization => ({
  look: toLook(row),
  mainRiotId: row.main_riot_id,
  chosenBadges: row.selected_badges,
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

const toMatch = (row: PlayerMatchViewRow): PlayedMatch => ({
  matchId: row.match_id,
  editionId: row.edition_id,
  editionName: row.edition_name,
  editionType: row.edition_type,
  editionDate: row.edition_date,
  seasonId: row.season_id,
  matchNumber: row.match_number,
  matchday: row.matchday,
  durationSeconds: row.duration_seconds,
  team: row.team,
  role: row.role,
  champion: championName(row.champion),
  result: row.result,
  kills: row.kills,
  deaths: row.deaths,
  assists: row.assists,
  gold: row.gold,
});

const toRating = (
  row: SeasonRatingRow,
  counted: Pick<SeasonRatingView, 'editionsPlayed' | 'topChampions'>,
): SeasonRatingView => ({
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
  // Postgres renvoie les nombres décimaux sous forme de texte.
  kda: Number(row.kda),
  recentForm: row.recent_form,
  previousRating: row.previous_rating,
  breakdown: row.breakdown,
  ...counted,
});

/** Ce qu'une note de saison ne dit pas : il se compte sur ses matchs, comme dans la page Saisons. */
const countedOn = (matches: readonly PlayedMatch[]) => ({
  editionsPlayed: new Set(matches.map(({ editionId }) => editionId)).size,
  topChampions: cardChampions(matches),
});

export async function loadPlayer(
  client: PostgrestClient,
  slug: string,
  playerId: string,
): Promise<PlayerPageData | MergedPlayer | null> {
  if (!UUID.test(playerId)) return null;
  const organization = await organizationId(client, slug);
  // Profil et matchs en même temps : les matchs ne servent à rien sans profil,
  // mais les attendre l'un après l'autre coûte un aller-retour sur mobile.
  const [profile, matches, card, timeline, badges, teams, seasons, ratings] = await Promise.all([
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
        'match_id, edition_id, edition_name, edition_type, edition_date, season_id, match_number, matchday, duration_seconds, team, role, champion, result, kills, deaths, assists, gold',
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
      .select('season_id, publication_id, published_at, edition_name, rating_before, rating, tier')
      .eq('organization_id', organization)
      .eq('player_id', playerId)
      .order('published_at')
      .order('publication_id')
      .overrideTypes<PlayerTimelineViewRow[], { merge: false }>(),
    loadBadgeWins(client, playerId),
    loadTeamColors(client, organization),
    loadSeasons(client, organization),
    client
      .from('player_season_ratings')
      .select('*')
      .eq('organization_id', organization)
      .eq('player_id', playerId)
      .overrideTypes<(SeasonRatingRow & { readonly season_id: string })[], { merge: false }>(),
  ]);
  if (profile.error) throw profile.error;
  if (!profile.data) return mergedInto(client, organization, playerId);
  if (matches.error) throw matches.error;
  if (ratings.error) throw ratings.error;

  const row = profile.data;
  const played = matches.data.map(toMatch);
  const matchesOf = Map.groupBy(played, ({ seasonId }) => seasonId);
  const ratingOf = new Map(ratings.data.map((rating) => [rating.season_id, rating]));
  const team = permanentTeam(teams, row.team_tag ?? '');
  const rated = seasons.flatMap((season) => {
    const rating = ratingOf.get(season.id);
    return rating === undefined ? [] : [{ ...season, rating }];
  });
  // La bannière attend cette deuxième lecture : sans elle, la page bougerait sous les yeux.
  const [hiddenPlayerIds, story, ...rankings] = await Promise.all([
    loadHiddenPlayerIds(client, organization),
    loadStory(client, organization, { matches: played, teams, badges }),
    ...rated.map(({ id }) =>
      loadRanking(client, playerId, { seasonId: id, isActive: id === row.season_id }),
    ),
  ]);
  return {
    // Sans elle, la page reste entière : la carte garde l'allure de son palier. C'est
    // aussi ce qui arrive tant que la base en ligne n'a pas la vue (ticket #38).
    ...(card.data && { customization: toCustomization(card.data) }),
    // De même pour la frise : sans elle, sa courbe ne paraît pas (ADR 0056).
    ...(timeline.data && {
      timeline: timeline.data.map(toStep),
    }),
    ...(badges && { badges }),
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
          : toRating(
              {
                ...row,
                dominant_role: row.dominant_role,
                rating: row.rating,
                breakdown: row.breakdown,
              },
              { editionsPlayed: row.editions_played, topChampions: row.top_champions },
            ),
    },
    matches: played,
    seasons: rated.map(({ id, name, rating }, i) => ({
      seasonId: id,
      name,
      rating: toRating(rating, countedOn(matchesOf.get(id) ?? [])),
      ranking: rankings[i],
    })),
    teams,
    hiddenPlayerIds,
    story,
  };
}

const STORY_COLUMNS =
  'match_id, edition_id, match_number, is_final, winner_team, line, side, player_id, nickname, team, role, result';

type StoryRow = Pick<
  MatchViewRow,
  'match_id' | 'match_number' | 'is_final' | 'winner_team' | 'player_id' | 'nickname' | 'team'
> &
  Pick<LineupLine, 'side' | 'role' | 'result'> & { readonly edition_id: string };

/**
 * Ses titres et les dix joueurs de ses matchs, en une lecture : tous les matchs de ses éditions,
 * parce qu'une finale peut se jouer sans lui (ADR 0081). Undefined si elle échoue.
 */
async function loadStory(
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
            .select(STORY_COLUMNS)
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
    titles: titles.map(({ editionId, seasonId, teamTag }) => ({
      editionId,
      name: names.get(editionId) ?? '',
      seasonId,
      teamTag,
    })),
    lineups: rows
      .filter((row) => own.has(row.match_id))
      .map((row) => ({
        matchId: row.match_id,
        side: row.side,
        playerId: row.player_id,
        nickname: row.nickname,
        team: row.team,
        role: row.role,
        result: row.result,
      })),
  };
}

/** Son rang dans une saison, et le palier de chacun ; undefined s'ils ne se lisent pas. */
async function loadRanking(
  client: PostgrestClient,
  playerId: string,
  { seasonId, isActive }: { readonly seasonId: string; readonly isActive: boolean },
): Promise<SeasonRanking | undefined> {
  const entries = await loadEntries(client, seasonId).catch(() => undefined);
  return (
    entries && {
      position: seasonPosition(entries, playerId, { isClosed: !isActive }),
      tiers: new Map(entries.map((e) => [e.playerId, e.tier])),
    }
  );
}

/** Les joueurs notés d'une saison. Leurs kills, morts et assists ne sont pas dans la vue du classement. */
export async function loadSeasonPeers(
  client: PostgrestClient,
  seasonId: string,
): Promise<readonly RolePeer[]> {
  const [entries, totals] = await Promise.all([
    loadEntries(client, seasonId),
    client
      .from('player_season_ratings')
      .select('player_id, wins, kills, deaths, assists')
      .eq('season_id', seasonId)
      .overrideTypes<
        (Pick<RolePeer, 'wins' | 'kills' | 'deaths' | 'assists'> & {
          readonly player_id: string;
        })[],
        { merge: false }
      >(),
  ]);
  if (totals.error) throw totals.error;
  const totalsOf = new Map(totals.data.map(({ player_id, ...own }) => [player_id, own]));
  return entries.flatMap((entry) => {
    const own = totalsOf.get(entry.playerId);
    return own === undefined ? [] : [{ ...entry, ...own }];
  });
}

/**
 * Les champions, le titre, le fond et les badges de quelques cartes, lus là où le profil les lit :
 * les mêmes champions, et les mêmes règles du domaine sur les choix. Les identifiants viennent
 * d'une page déjà limitée à l'organisation du site.
 */
export async function loadCardDetails(
  client: PostgrestClient,
  playerIds: readonly string[],
): Promise<ReadonlyMap<string, CardDetails>> {
  if (playerIds.length === 0) return new Map();
  const [profiles, cards, badges] = await Promise.all([
    client
      .from('player_profile_view')
      .select('player_id, top_champions, season_id')
      .in('player_id', playerIds)
      .overrideTypes<
        Pick<PlayerProfileViewRow, 'player_id' | 'top_champions' | 'season_id'>[],
        { merge: false }
      >(),
    client
      .from('player_card_view')
      .select('*')
      .in('player_id', playerIds)
      .overrideTypes<(PlayerCardViewRow & { player_id: string })[], { merge: false }>(),
    loadBadgeWinsOf(client, playerIds),
  ]);
  const profileOf = new Map(profiles.data?.map((row) => [row.player_id, row]));
  const cardOf = new Map(cards.data?.map((row) => [row.player_id, toCustomization(row)]));
  return new Map(
    playerIds.map((id) => {
      const [profile, card, wins] = [profileOf.get(id), cardOf.get(id), badges.get(id)];
      return [
        id,
        {
          champions: profile?.top_champions ?? [],
          ...(card && shownCustomization(card.look, card.career)),
          ...(wins && {
            badges: shownBadges(wins, profile?.season_id ?? null, card?.chosenBadges),
          }),
        },
      ];
    }),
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
