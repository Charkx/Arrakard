import { toFacts } from '#application/index.ts';
import {
  FIXTURE_ROWS,
  LEAGUE_ID,
  SEASON_ID,
  SIROCCO_ID,
  ZEPHYR_ID,
} from '#support/application/index.ts';
import { project, V1_RATING_RULES } from '#domain/index.ts';
import { describe, expect, it } from 'vitest';
import { toProjectionRows } from '#infrastructure/projections.ts';

/** Une saison, une ligue d'un match d'une ligne : Zéphyr gagne 3/1/7, Sirocco perd 1/3/2. */
const rows = toProjectionRows(project(toFacts(FIXTURE_ROWS), V1_RATING_RULES));

describe('toProjectionRows', () => {
  it('écrit une note par joueur et par saison, avec ses statistiques', () => {
    const winner = rows.player_season_ratings.find((r) => r.player_id === ZEPHYR_ID);

    expect(winner).toMatchObject({
      season_id: SEASON_ID,
      games: 1,
      wins: 1,
      losses: 0,
      winrate: 100,
      kda: 10,
      kills: 3,
      deaths: 1,
      assists: 7,
      recent_form: 'stable',
      previous_rating: null,
      top_champions: ['Ornn'],
    });
    expect(rows.player_season_ratings).toHaveLength(2);
  });

  it('écrit une ligne d’historique par joueur et par édition', () => {
    const loser = rows.player_edition_history.find((h) => h.player_id === SIROCCO_ID);

    expect(loser).toMatchObject({ edition_id: LEAGUE_ID, result: 'loss', games: 1, wins: 0 });
  });

  it('écrit le classement de soirée, une ligne par joueur, avec son rang et ses points', () => {
    const ranks = rows.edition_standings.map((s) => [s.player_id, s.rank]);

    expect(ranks).toEqual([
      [ZEPHYR_ID, 1],
      [SIROCCO_ID, 2],
    ]);
    expect(rows.edition_standings[0]).toMatchObject({ team: 'ARK', champion: 'Ornn', wins: 1 });
  });

  it('écrit un récap par publication, une ligne par joueur qui monte et une par nouveau', () => {
    const base = project(toFacts(FIXTURE_ROWS), V1_RATING_RULES);
    const riser = {
      playerId: ZEPHYR_ID,
      ratingBefore: 71,
      ratingAfter: 82,
      tier: 'gold',
      tierUp: true,
    } as const;
    const recap = {
      publicationId: 'p1',
      editionId: LEAGUE_ID,
      winnerTeam: 'ARK',
      eventMvpPlayerId: ZEPHYR_ID,
      risers: [riser],
      tierChangeCount: 2,
      newcomers: [{ playerId: SIROCCO_ID, rating: 64, tier: 'bronze' }],
    } as const;

    const { publication_recaps, recap_risers, recap_newcomers } = toProjectionRows({
      ...base,
      recaps: [recap],
    });

    expect(publication_recaps).toEqual([
      {
        publication_id: 'p1',
        edition_id: LEAGUE_ID,
        winner_team: 'ARK',
        event_mvp_player_id: ZEPHYR_ID,
        tier_change_count: 2,
        newcomer_count: 1,
      },
    ]);
    expect(recap_risers).toEqual([
      {
        publication_id: 'p1',
        player_id: ZEPHYR_ID,
        rating_before: 71,
        rating_after: 82,
        tier: 'gold',
        tier_up: true,
      },
    ]);
    expect(recap_newcomers).toEqual([
      { publication_id: 'p1', player_id: SIROCCO_ID, rating: 64, tier: 'bronze' },
    ]);
  });

  it('écrit une étape de frise par joueur et par publication', () => {
    const base = project(toFacts(FIXTURE_ROWS), V1_RATING_RULES);
    const [season] = base.seasonRatings;
    if (season === undefined) throw new Error('Une note de saison est attendue.');
    const step = {
      playerId: ZEPHYR_ID,
      publicationId: 'p1',
      seasonId: SEASON_ID,
      ratingBefore: null,
      rating: { ...season.rating, rating: 82, tier: 'gold' as const },
      dominantRole: 'TOP' as const,
      games: 4,
      editionsPlayed: 2,
      topChampions: ['Ornn'],
    };

    expect(toProjectionRows({ ...base, timeline: [step] }).player_timeline).toEqual([
      {
        publication_id: 'p1',
        player_id: ZEPHYR_ID,
        season_id: SEASON_ID,
        rating_before: null,
        rating: 82,
        impact: season.rating.impact,
        consistency: season.rating.consistency,
        clutch: season.rating.clutch,
        tier: 'gold',
        dominant_role: 'TOP',
        games: 4,
        editions_played: 2,
        top_champions: ['Ornn'],
      },
    ]);
  });

  it('écrit un bilan par joueur et par saison, sans rang ni meilleure édition s’il n’en a pas', () => {
    const base = project(toFacts(FIXTURE_ROWS), V1_RATING_RULES);
    const mine = { seasonId: SEASON_ID, playerId: ZEPHYR_ID };

    const { season_reviews } = toProjectionRows({
      ...base,
      seasonReviews: [
        {
          ...mine,
          startRating: 70,
          bestEdition: { editionId: LEAGUE_ID, gain: 14 },
          position: { rank: 7, rankedPlayers: 40 },
          eventMvpTitles: 4,
        },
        { ...mine, startRating: null, bestEdition: null, position: null, eventMvpTitles: 0 },
      ],
    });

    const ids = { season_id: SEASON_ID, player_id: ZEPHYR_ID };
    expect(season_reviews).toEqual([
      {
        ...ids,
        start_rating: 70,
        best_edition_id: LEAGUE_ID,
        best_edition_gain: 14,
        rank: 7,
        ranked_players: 40,
        event_mvp_titles: 4,
      },
      {
        ...ids,
        start_rating: null,
        best_edition_id: null,
        best_edition_gain: null,
        rank: null,
        ranked_players: null,
        event_mvp_titles: 0,
      },
    ]);
  });

  it('écrit une ligne par récompense de saison, sans les valeurs des autres', () => {
    const base = project(toFacts(FIXTURE_ROWS), V1_RATING_RULES);
    const empty = {
      season_id: SEASON_ID,
      player_id: ZEPHYR_ID,
      partner_id: null,
      games: null,
      wins: null,
      rating_before: null,
      rating_after: null,
      titles: null,
    };

    const { season_rewards } = toProjectionRows({
      ...base,
      seasonRewards: [
        { seasonId: SEASON_ID, kind: 'seasonChampion', playerId: ZEPHYR_ID },
        {
          seasonId: SEASON_ID,
          kind: 'mostImproved',
          playerId: ZEPHYR_ID,
          ratingBefore: 68,
          ratingAfter: 82,
        },
        { seasonId: SEASON_ID, kind: 'breakthrough', playerId: ZEPHYR_ID },
        { seasonId: SEASON_ID, kind: 'mostGames', playerId: ZEPHYR_ID },
        { seasonId: SEASON_ID, kind: 'mostEventMvps', playerId: ZEPHYR_ID, titles: 3 },
        {
          seasonId: SEASON_ID,
          kind: 'bestDuo',
          playerIds: [ZEPHYR_ID, SIROCCO_ID],
          games: 6,
          wins: 5,
        },
      ],
    });

    expect(season_rewards).toEqual([
      { ...empty, kind: 'seasonChampion' },
      { ...empty, kind: 'mostImproved', rating_before: 68, rating_after: 82 },
      { ...empty, kind: 'breakthrough' },
      { ...empty, kind: 'mostGames' },
      { ...empty, kind: 'mostEventMvps', titles: 3 },
      { ...empty, kind: 'bestDuo', partner_id: SIROCCO_ID, games: 6, wins: 5 },
    ]);
  });

  it('écrit une ligne par joueur, par badge et par édition', () => {
    const base = project(toFacts(FIXTURE_ROWS), V1_RATING_RULES);

    const { player_badges } = toProjectionRows({
      ...base,
      badges: [{ playerId: ZEPHYR_ID, kind: 'flawless', editionId: LEAGUE_ID, count: 2 }],
    });

    expect(player_badges).toEqual([
      { player_id: ZEPHYR_ID, kind: 'flawless', edition_id: LEAGUE_ID, count: 2 },
    ]);
  });

  it('range l’avant/après d’une note de patch, colonne par colonne', () => {
    const base = project(toFacts(FIXTURE_ROWS), V1_RATING_RULES);

    const { patch_note_shifts } = toProjectionRows({
      ...base,
      patchNoteShifts: [
        {
          patchNoteId: 'n1',
          playerId: ZEPHYR_ID,
          dominantRole: 'TOP',
          ratingBefore: 92,
          ratingAfter: null,
          tierBefore: 'elite',
          tierAfter: null,
        },
      ],
    });

    expect(patch_note_shifts).toEqual([
      {
        patch_note_id: 'n1',
        player_id: ZEPHYR_ID,
        dominant_role: 'TOP',
        rating_before: 92,
        rating_after: null,
        tier_before: 'elite',
        tier_after: null,
      },
    ]);
  });
});
