import {
  championName,
  editionStatus,
  seasonScope,
  shownCustomization,
  type BadgeKind,
  type EditionType,
  type Role,
  type Tier,
} from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { CardDetails } from '../../shared/components/PlayerCard.tsx';
import { todayInParis } from '../../shared/today.ts';
import type { PlayerCustomization } from '../../features/player/customization.ts';
import type {
  BadgeWinView,
  MergedPlayer,
  PlayerPageData,
  TimelineStepView,
} from '../../features/player/player.ts';
import { permanentTeam } from '../../shared/identity/team-colors.ts';
import { organizationId, UUID } from './common/api.ts';
import {
  toLook,
  type LookRow,
  type PlayerMatchViewRow,
  type PlayerProfileViewRow,
} from './common/players.ts';
import { loadTeamColors } from './common/teams.ts';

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

export async function loadPlayer(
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
export async function loadCardDetails(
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
