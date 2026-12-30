import type { Role } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import { toMatches } from '../../features/edition/edition.ts';
import type { HomeData, HomeRecap } from '../../features/home/home.ts';
import { finalScore } from '../../shared/final-score.ts';
import { organizationId } from './common/api.ts';
import { findActiveSeason } from './common/seasons.ts';
import { loadEntries } from './common/leaderboard.ts';
import {
  loadOngoingLeague,
  toHeader,
  toMatchPlayer,
  type EditionPageRow,
  type MatchViewRow,
  type StandingViewRow,
} from './common/editions.ts';
import { loadTeamColors } from './common/teams.ts';
import { loadScheduledMatches } from './common/scheduled-matches.ts';
import { loadNewcomers, loadRisers, toRecap, type RecapViewRow } from './common/recaps.ts';

export async function loadHome(client: PostgrestClient, slug: string): Promise<HomeData> {
  const organizationPromise = organizationId(client, slug);
  const [editions, season, lastRecap, scheduledMatches, teamColors] = await Promise.all([
    loadHomeEditions(client, organizationPromise),
    // La saison et le récap ne font que compléter l'accueil : sans eux, les éditions restent.
    loadHomeSeason(client, slug).catch(() => ({
      ...NO_SEASON,
      seasonUnread: true,
    })),
    loadLastRecap(client, organizationPromise).catch(() => null),
    organizationPromise.then((organization) => loadScheduledMatches(client, organization)),
    organizationPromise.then((organization) => loadTeamColors(client, organization)),
  ]);
  return { ...editions, ...season, lastRecap, scheduledMatches, teamColors };
}

type HomeSeason = Pick<
  HomeData,
  'seasonName' | 'players' | 'plannedEndDate' | 'mostEventMvps' | 'seasonUnread'
>;

const NO_SEASON: HomeSeason = {
  seasonName: null,
  players: [],
  plannedEndDate: null,
  mostEventMvps: null,
  seasonUnread: false,
};

async function loadHomeSeason(client: PostgrestClient, slug: string): Promise<HomeSeason> {
  const season = await findActiveSeason(client, slug);
  if (!season) return NO_SEASON;
  const [players, mostEventMvps] = await Promise.all([
    loadEntries(client, season.id),
    // Un record de moins : sans lui, la saison s'affiche quand même.
    loadMostEventMvps(client, season.id).catch(() => null),
  ]);
  return {
    seasonName: season.name,
    players,
    plannedEndDate: season.planned_end_date,
    mostEventMvps,
    seasonUnread: false,
  };
}

/**
 * Qui a le plus de titres de MVP de soirée ; à égalité, le mieux classé. La récompense « MVP » ne
 * le dit pas : elle passe au suivant si ce joueur en a déjà une autre (ADR 0083).
 */
async function loadMostEventMvps(
  client: PostgrestClient,
  seasonId: string,
): Promise<HomeData['mostEventMvps']> {
  const { data: review, error } = await client
    .from('season_reviews')
    .select('player_id, event_mvp_titles, player:players(nickname, archived)')
    .eq('season_id', seasonId)
    .gt('event_mvp_titles', 0)
    .order('event_mvp_titles', { ascending: false })
    .order('rank', { nullsFirst: false })
    .order('player_id')
    .limit(1)
    .maybeSingle<{
      player_id: string;
      event_mvp_titles: number;
      player: { nickname: string; archived: boolean };
    }>();
  if (error) throw error;
  return (
    review && { playerId: review.player_id, ...review.player, titles: review.event_mvp_titles }
  );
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
