import {
  championName,
  OFFICIAL_SCORING,
  parseScoring,
  type BannerPattern,
  type BestOf,
  type Round,
  type SeriesFact,
} from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import {
  toMatches,
  type EditionHeader,
  type MatchPlayerRow,
  type StandingRow,
} from '../../../features/edition/edition.ts';
import { followedLeague, type HomeData } from '../../../features/home/home.ts';
import { todayInParis } from '../../../shared/today.ts';
import { allRows } from './api.ts';
import { loadTeamColors } from './teams.ts';

/** La ligue en cours, ses matchs publiés et les équipes ; null s'il n'y en a pas. */
export async function loadOngoingLeague(
  client: PostgrestClient,
  organization: string,
  editions: HomeData['editions'],
): Promise<HomeData['league']> {
  const edition = followedLeague(editions, todayInParis());
  if (edition === null) return null;
  const [rows, teamColors] = await Promise.all([
    loadMatchRows(client, organization, edition.editionId),
    loadTeamColors(client, organization),
  ]);
  return { edition, matches: toMatches(rows), teamColors };
}

/**
 * Lit une vue entière d'une édition, en remplaçant chaque ligne par sa forme
 * dans le site. `toItem` porte le type de la ligne qu'il attend.
 */
export async function rowsOf<T>(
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

/** Dix lignes par partie : une édition de plus de 100 parties tient sur plusieurs pages. */
export async function loadMatchRows(
  client: PostgrestClient,
  organization: string,
  editionId: string,
): Promise<MatchPlayerRow[]> {
  const rows = await allRows((from, to) =>
    client
      .from('edition_matches_view')
      .select('*')
      .eq('organization_id', organization)
      .eq('edition_id', editionId)
      .order('match_id')
      .order('line')
      .order('side')
      .range(from, to)
      .overrideTypes<MatchViewRow[], { merge: false }>(),
  );
  return rows.map(toMatchPlayer);
}

export interface EditionPageRow {
  readonly edition_id: string;
  readonly name: string;
  readonly type: EditionHeader['type'];
  readonly date: string;
  readonly location: string | null;
  readonly description: string | null;
  readonly url: string | null;
  readonly arrakis_won: boolean | null;
  readonly season_id: string | null;
  readonly season_name: string | null;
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

export const toHeader = (r: EditionPageRow): EditionHeader => ({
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
  seasonId: r.season_id,
  seasonName: r.season_name,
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

export interface StandingViewRow {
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

export interface MatchViewRow {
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
  /** Absentes tant que la base en ligne n'a pas les séries (ADR 0074). */
  readonly series_id?: string | null;
  readonly round?: Round | null;
  readonly best_of?: BestOf | null;
  /** Absent tant que la base en ligne n'a pas la migration de l'or (ticket #282). */
  readonly gold?: number;
}

/** La série de cette ligne, si elle en a une. Une série de la phase finale n'a pas de journée. */
export const seriesField = (
  r: Pick<MatchViewRow, 'series_id' | 'round' | 'best_of'> & { readonly matchday?: number | null },
): { readonly series?: SeriesFact } => {
  if (r.series_id == null || r.best_of == null) return {};
  const round = r.round ?? null;
  const matchday = round === null ? (r.matchday ?? null) : null;
  return { series: { id: r.series_id, round, matchday, bestOf: r.best_of } };
};

export const toMatchPlayer = (r: MatchViewRow): MatchPlayerRow => ({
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
  ...(r.gold !== undefined && { gold: r.gold }),
  ...seriesField(r),
});
