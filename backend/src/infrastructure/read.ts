import {
  toFacts,
  type EditionRow,
  type FactRows,
  type MatchRow,
  type PerformanceRow,
  type PlayerRow,
  type SeasonRow,
} from '../application/index.ts';
import type { Drafts, Facts } from '../domain/index.ts';
import type { ProjectionRows } from './projections.ts';
import type { Db } from './tables.ts';

/** Les faits publiés d'une organisation, pour `project()` : les brouillons n'y sont pas (ADR 0012). */
export async function readFacts(db: Db, organizationId: string): Promise<Facts> {
  const seasons = await db<SeasonRow[]>`
    select id from seasons where organization_id = ${organizationId}`;
  const editions = await db<EditionRow[]>`
    select id, type, date::text, season_id, prestige, event_mvp_player_id
    from editions where organization_id = ${organizationId}`;
  const { matches, performances } = await readMatchRows(db, organizationId, { draft: false });
  const players = await db<PlayerRow[]>`
    select id, nickname from players where organization_id = ${organizationId}`;

  return toFacts({ seasons, editions, matches, performances, players });
}

/** Les brouillons d'une édition, pour l'aperçu d'une publication (ADR 0012). */
export async function readDrafts(
  db: Db,
  organizationId: string,
  editionId: string,
): Promise<Drafts> {
  const rows = await readMatchRows(db, organizationId, { draft: true, editionId });
  const { matches, performances } = toFacts({ ...rows, seasons: [], editions: [], players: [] });

  return { editionId, matches, performances };
}

/** Les matchs et leurs performances, publiés ou en brouillon, d'une édition ou de toutes. */
async function readMatchRows(
  db: Db,
  organizationId: string,
  { draft, editionId }: { readonly draft: boolean; readonly editionId?: string },
): Promise<Pick<FactRows, 'matches' | 'performances'>> {
  const ofEdition = editionId === undefined ? db`` : db`and m.edition_id = ${editionId}`;
  const matches = await db<MatchRow[]>`
    select m.id, m.edition_id, m.match_number, m.winner_team, m.duration_seconds
    from matches m
    where m.organization_id = ${organizationId} and m.draft = ${draft} ${ofEdition}`;
  const performances = await db<PerformanceRow[]>`
    select f.match_id, f.line, f.side, f.player_id, f.team, f.role, f.champion, f.result,
           f.kills, f.deaths, f.assists, f.gold
    from performances f join matches m on m.id = f.match_id
    where f.organization_id = ${organizationId} and m.draft = ${draft} ${ofEdition}`;

  return { matches, performances };
}

/** Les projections écrites pour une organisation, triées comme le domaine les produit. */
export async function readProjectionRows(db: Db, organizationId: string): Promise<ProjectionRows> {
  const ratings = await db<ProjectionRows['player_season_ratings'][number][]>`
    select season_id, player_id, dominant_role, rating, impact, consistency, clutch, tier, games, wins, losses,
           winrate, kda::float8 as kda, kills, deaths, assists, avg_gold, avg_gpm, recent_form,
           previous_rating, breakdown
    from player_season_ratings where organization_id = ${organizationId}
    order by season_id, player_id`;
  const history = await db<ProjectionRows['player_edition_history'][number][]>`
    select h.edition_id, h.player_id, h.career_rating, h.result, h.games, h.wins,
           h.kda::float8 as kda, h.kills, h.deaths, h.assists
    from player_edition_history h join editions e on e.id = h.edition_id
    where h.organization_id = ${organizationId}
    order by e.date, e.id, h.player_id`;
  const standings = await db<ProjectionRows['edition_standings'][number][]>`
    select s.edition_id, s.player_id, s.rank, s.team, s.role, s.champion, s.games, s.wins,
           s.losses, s.kills, s.deaths, s.assists, s.is_event_mvp, s.match_mvp_count,
           s.result_points, s.stat_points, s.mvp_points, s.points
    from edition_standings s join editions e on e.id = s.edition_id
    where s.organization_id = ${organizationId}
    order by e.date, e.id, s.rank, s.player_id`;

  return {
    player_season_ratings: [...ratings],
    player_edition_history: [...history],
    edition_standings: [...standings],
  };
}
