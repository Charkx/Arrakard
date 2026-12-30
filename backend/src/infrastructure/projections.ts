import type { Projections, SeasonReward } from '../domain/index.ts';

/**
 * Les projections du domaine, mises à plat : une propriété par colonne SQL
 * des tables de projection (`supabase/migrations`). `organization_id` est
 * ajouté à l'écriture.
 */
export interface ProjectionRows {
  readonly player_season_ratings: readonly Record<string, unknown>[];
  readonly player_edition_history: readonly Record<string, string | number | null>[];
  readonly edition_standings: readonly Record<string, string | number | boolean | null>[];
  readonly publication_recaps: readonly Record<string, string | number | null>[];
  readonly recap_risers: readonly Record<string, string | number | boolean>[];
  readonly recap_newcomers: readonly Record<string, string | number>[];
  readonly player_timeline: readonly Record<string, string | number | null | readonly string[]>[];
  readonly season_rewards: readonly Record<string, string | number | null>[];
  readonly season_reviews: readonly Record<string, string | number | null>[];
  readonly patch_note_shifts: readonly Record<string, string | number | null>[];
  readonly player_badges: readonly Record<string, string | number>[];
  readonly scheduled_match_results: readonly Record<string, string>[];
}

export function toProjectionRows(projections: Projections): ProjectionRows {
  return {
    player_season_ratings: projections.seasonRatings.map((r) => ({
      season_id: r.seasonId,
      player_id: r.playerId,
      dominant_role: r.dominantRole,
      rating: r.rating.rating,
      impact: r.rating.impact,
      consistency: r.rating.consistency,
      clutch: r.rating.clutch,
      tier: r.rating.tier,
      games: r.stats.games,
      wins: r.stats.wins,
      losses: r.stats.losses,
      winrate: r.stats.winrate,
      kda: r.stats.kda,
      kills: r.stats.kills,
      deaths: r.stats.deaths,
      assists: r.stats.assists,
      avg_gold: r.stats.avgGold,
      avg_gpm: r.stats.avgGpm,
      recent_form: r.stats.recentForm,
      previous_rating: r.previousRating,
      breakdown: r.breakdown,
      top_champions: r.topChampions,
    })),
    player_edition_history: projections.editionHistory.map((h) => ({
      edition_id: h.editionId,
      player_id: h.playerId,
      career_rating: h.careerRating,
      result: h.result,
      games: h.stats.games,
      wins: h.stats.wins,
      kda: h.stats.kda,
      kills: h.stats.kills,
      deaths: h.stats.deaths,
      assists: h.stats.assists,
    })),
    edition_standings: projections.editionStandings.flatMap((standings) =>
      standings.rows.map((row) => ({
        edition_id: standings.editionId,
        player_id: row.playerId,
        rank: row.rank,
        team: row.team,
        role: row.role,
        champion: row.champion,
        games: row.games,
        wins: row.wins,
        losses: row.losses,
        kills: row.kills,
        deaths: row.deaths,
        assists: row.assists,
        is_event_mvp: row.isEventMvp,
        match_mvp_count: row.matchMvpCount,
        result_points: row.resultPoints,
        stat_points: row.statPoints,
        mvp_points: row.mvpPoints,
        points: row.points,
      })),
    ),
    publication_recaps: projections.recaps.map((r) => ({
      publication_id: r.publicationId,
      edition_id: r.editionId,
      winner_team: r.winnerTeam,
      event_mvp_player_id: r.eventMvpPlayerId,
      tier_change_count: r.tierChangeCount,
      newcomer_count: r.newcomers.length,
    })),
    recap_risers: projections.recaps.flatMap((r) =>
      r.risers.map((riser) => ({
        publication_id: r.publicationId,
        player_id: riser.playerId,
        rating_before: riser.ratingBefore,
        rating_after: riser.ratingAfter,
        tier: riser.tier,
        tier_up: riser.tierUp,
      })),
    ),
    recap_newcomers: projections.recaps.flatMap((r) =>
      r.newcomers.map((newcomer) => ({
        publication_id: r.publicationId,
        player_id: newcomer.playerId,
        rating: newcomer.rating,
        tier: newcomer.tier,
      })),
    ),
    player_timeline: projections.timeline.map((step) => ({
      publication_id: step.publicationId,
      player_id: step.playerId,
      season_id: step.seasonId,
      rating_before: step.ratingBefore,
      rating: step.rating.rating,
      impact: step.rating.impact,
      consistency: step.rating.consistency,
      clutch: step.rating.clutch,
      tier: step.rating.tier,
      dominant_role: step.dominantRole,
      games: step.games,
      editions_played: step.editionsPlayed,
      top_champions: step.topChampions,
    })),
    season_rewards: projections.seasonRewards.map(toRewardRow),
    season_reviews: projections.seasonReviews.map((r) => ({
      season_id: r.seasonId,
      player_id: r.playerId,
      start_rating: r.startRating,
      best_edition_id: r.bestEdition?.editionId ?? null,
      best_edition_gain: r.bestEdition?.gain ?? null,
      rank: r.position?.rank ?? null,
      ranked_players: r.position?.rankedPlayers ?? null,
      event_mvp_titles: r.eventMvpTitles,
    })),
    patch_note_shifts: projections.patchNoteShifts.map((s) => ({
      patch_note_id: s.patchNoteId,
      player_id: s.playerId,
      dominant_role: s.dominantRole,
      rating_before: s.ratingBefore,
      rating_after: s.ratingAfter,
      tier_before: s.tierBefore,
      tier_after: s.tierAfter,
    })),
    player_badges: projections.badges.map((b) => ({
      player_id: b.playerId,
      kind: b.kind,
      edition_id: b.editionId,
      count: b.count,
    })),
    scheduled_match_results: projections.scheduledMatchResults.map((r) => ({
      match_id: r.matchId,
      scheduled_match_id: r.scheduledMatchId,
    })),
  };
}

/** Une ligne a toutes les colonnes : celles des autres récompenses restent nulles. */
function toRewardRow(reward: SeasonReward): ProjectionRows['season_rewards'][number] {
  const row = {
    season_id: reward.seasonId,
    kind: reward.kind,
    player_id: reward.kind === 'bestDuo' ? reward.playerIds[0] : reward.playerId,
    partner_id: null,
    games: null,
    wins: null,
    rating_before: null,
    rating_after: null,
    titles: null,
  };
  switch (reward.kind) {
    case 'seasonChampion':
    case 'breakthrough':
    case 'mostGames':
      return row;
    case 'mostImproved':
      return { ...row, rating_before: reward.ratingBefore, rating_after: reward.ratingAfter };
    case 'mostEventMvps':
      return { ...row, titles: reward.titles };
    case 'bestDuo':
      return { ...row, partner_id: reward.playerIds[1], games: reward.games, wins: reward.wins };
  }
}
