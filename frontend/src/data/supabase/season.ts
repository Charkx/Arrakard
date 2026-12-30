import { cardChampions, championName, shownBadges } from '@arrakis/backend/domain';
import type { AlbumData, AlbumSeason, PlayerSeasonReview } from '../../features/album/album.ts';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { GalleryData } from '../../features/gallery/gallery.ts';
import type { LeaderboardData } from '../../features/leaderboard/leaderboard.ts';
import type { SeasonCardDetails } from '../../shared/components/PlayerCard.tsx';
import { organizationId } from './common/api.ts';
import { loadBadgeWins } from './common/badges.ts';
import { findActiveSeason } from './common/seasons.ts';
import { loadEntries, toEntry, type LeaderboardViewRow } from './common/leaderboard.ts';
import { loadRewards } from './common/season-rewards.ts';
import type { PlayerMatchViewRow } from './common/players.ts';
import { loadTeamColors } from './common/teams.ts';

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

export async function loadLeaderboard(
  client: PostgrestClient,
  slug: string,
): Promise<LeaderboardData> {
  const { players, ...season } = await loadSeasonPlayers(client, slug, (seasonId) =>
    loadEntries(client, seasonId),
  );
  return { ...season, entries: players };
}

/** Une ligne de la vue `gallery_view` (migration 20261223040000_gallery.sql). */
interface GalleryViewRow extends LeaderboardViewRow {
  readonly aliases: readonly string[];
}

export async function loadGallery(client: PostgrestClient, slug: string): Promise<GalleryData> {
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

export async function loadAlbum(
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
    client
      .from('player_matches_view')
      .select('player_id, champion, result, kills, deaths, assists')
      .eq('season_id', seasonId)
      .in('player_id', playerIds)
      .overrideTypes<
        (Pick<PlayerMatchViewRow, 'champion' | 'result' | 'kills' | 'deaths' | 'assists'> & {
          player_id: string;
        })[],
        { merge: false }
      >(),
    Promise.all(playerIds.map((id) => loadBadgeWins(client, id))),
  ]);
  if (played.error) throw played.error;
  const rows = played.data.map((row) => ({ ...row, champion: championName(row.champion) }));
  const byPlayer = Map.groupBy(rows, (row) => row.player_id);
  return new Map(
    playerIds.map((id, i) => {
      const wins = badges[i];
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
