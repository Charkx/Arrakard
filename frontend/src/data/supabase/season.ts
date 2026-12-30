import { cardChampions, championName, shownBadges } from '@arrakis/backend/domain';
import type { AlbumData, AlbumSeason, PlayerSeasonReview } from '../../features/album/album.ts';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { LeaderboardData } from '../../features/leaderboard/leaderboard.ts';
import type { SeasonCardDetails } from '../../shared/components/PlayerCard.tsx';
import { allRows, organizationId } from './common/api.ts';
import { loadBadgeWinsOf } from './common/badges.ts';
import { findActiveSeason, loadSeasons, type SeasonRow } from './common/seasons.ts';
import { loadEntries } from './common/leaderboard.ts';
import { loadRewards } from './common/season-rewards.ts';
import type { PlayerMatchViewRow } from './common/players.ts';
import { loadTeamColors } from './common/teams.ts';

/** Le classement de la saison active, et les équipes permanentes. */
export async function loadLeaderboard(
  client: PostgrestClient,
  slug: string,
): Promise<LeaderboardData> {
  // La saison et ses joueurs se lisent en même temps que l'organisation et ses
  // équipes : un aller-retour de moins sur mobile. L'organisation reste vérifiée,
  // pour qu'un slug faux soit une erreur et non une page vide.
  const [season, teamColors] = await Promise.all([
    findActiveSeason(client, slug).then(async (active) =>
      active
        ? { seasonName: active.name, entries: await loadEntries(client, active.id) }
        : { seasonName: null, entries: [] },
    ),
    organizationId(client, slug).then((organization) => loadTeamColors(client, organization)),
  ]);
  return { ...season, teamColors };
}

export async function loadAlbum(
  client: PostgrestClient,
  slug: string,
  seasonId: string | null,
): Promise<AlbumData> {
  const organization = await organizationId(client, slug);
  const seasons = (await loadSeasons(client, organization)).map(toAlbumSeason);
  const season = seasonId === null ? seasons[0] : seasons.find((s) => s.seasonId === seasonId);
  if (!season) {
    return { seasons, season: null, players: [], teamColors: [], rewards: [], winners: new Map() };
  }

  const [players, rewards, teamColors] = await Promise.all([
    loadEntries(client, season.seasonId),
    // Sans elles, l'album garde ses cartes. C'est aussi ce qui arrive tant que la base en
    // ligne n'a pas la table.
    loadRewards(client, organization, season.seasonId).catch(() => null),
    loadTeamColors(client, organization),
  ]);
  return {
    seasons,
    season,
    players,
    teamColors,
    rewards: rewards?.rewards ?? null,
    winners: rewards?.winners ?? new Map(),
  };
}

const toAlbumSeason = (row: SeasonRow): AlbumSeason => ({
  seasonId: row.id,
  name: row.name,
  closed: row.status === 'closed',
  plannedEndDate: row.planned_end_date ?? null,
});

/**
 * Les champions les plus joués et les badges les plus rares de ces joueurs dans une saison, close
 * ou non : comptés à chaque lecture sur les matchs publiés, donc à jour après une correction.
 */
export async function loadSeasonCardDetails(
  client: PostgrestClient,
  seasonId: string,
  playerIds: readonly string[],
): Promise<ReadonlyMap<string, SeasonCardDetails>> {
  if (playerIds.length === 0) return new Map();
  const [played, badges] = await Promise.all([
    // Un lot de cartes peut avoir plus de parties que l'API n'en rend à la fois.
    allRows((from, to) =>
      client
        .from('player_matches_view')
        .select('player_id, champion, result, kills, deaths, assists')
        .eq('season_id', seasonId)
        .in('player_id', playerIds)
        .order('match_id')
        .order('player_id')
        .range(from, to)
        .overrideTypes<
          (Pick<PlayerMatchViewRow, 'champion' | 'result' | 'kills' | 'deaths' | 'assists'> & {
            player_id: string;
          })[],
          { merge: false }
        >(),
    ),
    loadBadgeWinsOf(client, playerIds),
  ]);
  const rows = played.map((row) => ({ ...row, champion: championName(row.champion) }));
  const byPlayer = Map.groupBy(rows, (row) => row.player_id);
  return new Map(
    playerIds.map((id) => {
      const wins = badges.get(id);
      return [
        id,
        {
          champions: cardChampions(byPlayer.get(id) ?? []),
          ...(wins && { badges: shownBadges(wins, seasonId) }),
        },
      ];
    }),
  );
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

export async function loadSeasonReview(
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
