import {
  toFacts,
  toTeamFact,
  type EditionParticipantRow,
  type EditionRow,
  type FactRows,
  type MatchRow,
  type PatchNoteRow,
  type PerformanceRow,
  type PlayerRow,
  type PublicationRow,
  type ScheduledMatchRow,
  type SeasonRow,
  type TeamRow,
} from '../application/index.ts';
import {
  BADGE_KINDS,
  SEASON_REWARD_KINDS,
  type Drafts,
  type Facts,
  type TeamFact,
} from '../domain/index.ts';
import type { ProjectionRows } from './projections.ts';
import type { Db } from './tables.ts';

/** Les chaînes suivies d'une organisation, dans l'ordre ; aucune si son nom court est inconnu. */
export async function readFollowedChannels(
  db: Db,
  organizationSlug: string,
): Promise<readonly string[]> {
  const rows = await db<{ login: string }[]>`
    select c.login from followed_channels c join organizations o on o.id = c.organization_id
    where o.slug = ${organizationSlug} order by c.position`;
  return rows.map((row) => row.login);
}

/** Les faits publiés d'une organisation, pour `project()` : les brouillons n'y sont pas (ADR 0012). */
export async function readFacts(db: Db, organizationId: string): Promise<Facts> {
  const seasons = await db<SeasonRow[]>`
    select id, status, closed_at, reward_rules from seasons where organization_id = ${organizationId}`;
  const editions = await db<EditionRow[]>`
    select id, type, date::text, season_id, prestige, event_mvp_player_id, scoring, arrakis_won
    from editions where organization_id = ${organizationId}`;
  const { matches, performances } = await readMatchRows(db, organizationId, { draft: false });
  const players = await db<PlayerRow[]>`
    select id, nickname from players where organization_id = ${organizationId}`;
  const publications = await db<PublicationRow[]>`
    select id, edition_id, published_at, match_ids, designates_event_mvp
    from publications where organization_id = ${organizationId}`;
  const patchNotes = await db<PatchNoteRow[]>`
    select id, published_at, rules, season_id
    from patch_notes where organization_id = ${organizationId}`;

  const teams = await readTeamRows(db, organizationId);
  const scheduledMatches = await db<ScheduledMatchRow[]>`
    select id, edition_id, matchday, team_a_id, team_b_id, starts_at, created_at, cancelled,
           forfeit_team_id
    from scheduled_matches where organization_id = ${organizationId}`;

  // Une édition archivée n'a jamais de match ; sans ses participants, elle ne donne aucun badge.
  const participants = await db<EditionParticipantRow[]>`
    select ep.edition_id, ep.player_id
    from edition_participants ep join editions e on e.id = ep.edition_id
    where ep.organization_id = ${organizationId} and e.archived_at is null`;

  return toFacts({
    seasons,
    editions,
    matches,
    performances,
    players,
    publications,
    patch_notes: patchNotes,
    edition_participants: participants,
    teams,
    scheduled_matches: scheduledMatches,
  });
}

const readTeamRows = (db: Db, organizationId: string): Promise<TeamRow[]> =>
  db<TeamRow[]>`
    select id, tag, name, archived_at, former_tags, former_names
    from teams where organization_id = ${organizationId} order by id`;

/** Toutes les équipes, archivées comprises, avec leurs anciens noms. */
export const readTeams = async (db: Db, organizationId: string): Promise<readonly TeamFact[]> =>
  (await readTeamRows(db, organizationId)).map(toTeamFact);

/** Les brouillons d'une édition, pour l'aperçu d'une publication (ADR 0012). */
export async function readDrafts(
  db: Db,
  organizationId: string,
  editionId: string,
): Promise<Drafts> {
  const rows = await readMatchRows(db, organizationId, { draft: true, editionId });
  const { matches, performances } = toFacts({
    ...rows,
    seasons: [],
    editions: [],
    players: [],
    publications: [],
    patch_notes: [],
    edition_participants: [],
    teams: [],
    scheduled_matches: [],
  });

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
    select m.id, m.edition_id, m.match_number, m.winner_team, m.duration_seconds, m.is_final,
           m.mvp_player_id, m.matchday, m.series_id, se.round as series_round,
           se.matchday as series_matchday, se.best_of
    from matches m left join series se on se.id = m.series_id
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
           previous_rating, breakdown, top_champions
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
    from edition_standings s
    join editions e on e.id = s.edition_id
    join players p on p.id = s.player_id
    where s.organization_id = ${organizationId}
    order by e.date, e.id, s.rank, p.nickname collate "fr-x-icu", s.player_id`;
  const recaps = await db<ProjectionRows['publication_recaps'][number][]>`
    select r.publication_id, r.edition_id, r.winner_team, r.event_mvp_player_id, r.tier_change_count,
           r.newcomer_count
    from publication_recaps r join publications p on p.id = r.publication_id
    where r.organization_id = ${organizationId}
    order by p.published_at, p.id`;
  const risers = await db<ProjectionRows['recap_risers'][number][]>`
    select r.publication_id, r.player_id, r.rating_before, r.rating_after, r.tier, r.tier_up
    from recap_risers r join publications p on p.id = r.publication_id
    where r.organization_id = ${organizationId}
    order by p.published_at, p.id, r.rating_after - r.rating_before desc, r.player_id`;
  const newcomers = await db<ProjectionRows['recap_newcomers'][number][]>`
    select n.publication_id, n.player_id, n.rating, n.tier
    from recap_newcomers n join publications p on p.id = n.publication_id
    where n.organization_id = ${organizationId}
    order by p.published_at, p.id, n.rating desc, n.player_id`;
  const timeline = await db<ProjectionRows['player_timeline'][number][]>`
    select t.publication_id, t.player_id, t.season_id, t.rating_before, t.rating, t.impact, t.consistency,
           t.clutch, t.tier, t.dominant_role, t.games, t.editions_played, t.top_champions
    from player_timeline t join publications p on p.id = t.publication_id
    where t.organization_id = ${organizationId}
    order by p.published_at, p.id, t.player_id`;
  const rewards = await db<ProjectionRows['season_rewards'][number][]>`
    select season_id, kind, player_id, partner_id, games, wins, rating_before, rating_after, titles
    from season_rewards
    where organization_id = ${organizationId}
    order by season_id, array_position(${[...SEASON_REWARD_KINDS]}::text[], kind)`;
  const reviews = await db<ProjectionRows['season_reviews'][number][]>`
    select season_id, player_id, start_rating, best_edition_id, best_edition_gain, rank,
           ranked_players, event_mvp_titles
    from season_reviews
    where organization_id = ${organizationId}
    order by season_id, player_id`;
  const shifts = await db<ProjectionRows['patch_note_shifts'][number][]>`
    select s.patch_note_id, s.player_id, s.dominant_role, s.rating_before, s.rating_after,
           s.tier_before, s.tier_after
    from patch_note_shifts s join patch_notes n on n.id = s.patch_note_id
    where s.organization_id = ${organizationId}
    order by n.published_at, n.id, s.player_id`;
  const badges = await db<ProjectionRows['player_badges'][number][]>`
    select b.player_id, b.kind, b.edition_id, b.count
    from player_badges b join editions e on e.id = b.edition_id
    where b.organization_id = ${organizationId}
    order by e.date, e.id, array_position(${[...BADGE_KINDS]}::text[], b.kind), b.player_id`;
  const scheduledMatchResults = await db<ProjectionRows['scheduled_match_results'][number][]>`
    select r.match_id, r.scheduled_match_id
    from scheduled_match_results r
    join matches m on m.id = r.match_id
    left join publications p on p.edition_id = m.edition_id and m.id = any(p.match_ids)
    where r.organization_id = ${organizationId}
    order by p.published_at, p.id, m.match_number, m.id`;

  return {
    player_season_ratings: [...ratings],
    player_edition_history: [...history],
    edition_standings: [...standings],
    publication_recaps: [...recaps],
    recap_risers: [...risers],
    recap_newcomers: [...newcomers],
    player_timeline: [...timeline],
    season_rewards: [...rewards],
    season_reviews: [...reviews],
    patch_note_shifts: [...shifts],
    player_badges: [...badges],
    scheduled_match_results: [...scheduledMatchResults],
  };
}
