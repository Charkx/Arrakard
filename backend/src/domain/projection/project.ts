import { championName } from '../champion/champions.ts';
import type { MatchResult, Performance } from '../performance.ts';
import { computeRating } from '../rating/rating.ts';
import { rulesInForce } from '../rating/in-force.ts';
import type { RatingRules } from '../rating/rules.ts';
import {
  computeEventStandings,
  type EventFacts,
  type EventStandingRow,
} from '../standings/event-standings.ts';
import { computePlayerStats, type PlayerStats } from '../stats/stats.ts';
import type { EditionFact, Facts } from '../facts.ts';
import { scheduledMatchResults, type ScheduledMatchResult } from '../match/scheduled.ts';
import {
  chronological,
  compareStrings,
  editionsInOrder,
  nicknamesOf,
  type Played,
} from './played.ts';
import { projectBadges, type BadgeAward } from './badges.ts';
import { projectPatchNoteShifts, type PatchNoteShift } from './patch-notes.ts';
import { projectRecaps, type Recap } from './recap.ts';
import { projectTimeline, type TimelineStep } from './timeline.ts';
import { projectSeasonRewards, type SeasonReward } from './season-rewards.ts';
import { projectSeasonReviews, type SeasonReview } from './season-reviews.ts';
import { projectSeasonRatings, type SeasonRating } from './season-ratings.ts';
import { withCurrentTeams } from '../team/rename.ts';

/** Ce qu'un joueur a fait lors d'une édition, et sa note de carrière à l'issue. */
export interface EditionHistoryEntry {
  readonly playerId: string;
  readonly editionId: string;
  /** Note cumulée sur toutes les éditions qui comptent, jusqu'à celle-ci incluse. */
  readonly careerRating: number;
  /** Gagnée si plus de la moitié des matchs de l'édition sont gagnés. */
  readonly result: MatchResult;
  readonly stats: PlayerStats;
}

export interface EditionStandings {
  readonly editionId: string;
  readonly rows: readonly EventStandingRow[];
}

/** Projections : tout ce qui se recalcule à partir des faits (ADR 0003). */
export interface Projections {
  readonly seasonRatings: readonly SeasonRating[];
  readonly editionHistory: readonly EditionHistoryEntry[];
  readonly editionStandings: readonly EditionStandings[];
  readonly recaps: readonly Recap[];
  /** La frise de tous les joueurs (glossaire). */
  readonly timeline: readonly TimelineStep[];
  /** Les récompenses de chaque saison, celle en cours comprise (ADR 0058). */
  readonly seasonRewards: readonly SeasonReward[];
  /** Le bilan de chaque joueur dans chaque saison, celle en cours comprise (ADR 0063). */
  readonly seasonReviews: readonly SeasonReview[];
  /** L'avant/après (glossaire) de chaque note de patch. */
  readonly patchNoteShifts: readonly PatchNoteShift[];
  /** Les badges de tous les joueurs, chacun avec son édition d'origine (ADR 0061). */
  readonly badges: readonly BadgeAward[];
  /** Les matchs à venir déjà joués, et par quels matchs publiés (ADR 0062). */
  readonly scheduledMatchResults: readonly ScheduledMatchResult[];
}

/**
 * Recalcule toutes les projections à partir des faits. Fonction pure et
 * déterministe : l'ordre de stockage des faits n'a aucune influence. Chaque
 * édition est notée avec la formule en vigueur ; sans note de patch, c'est
 * `originRules`, la formule d'origine.
 */
export function project(recorded: Facts, originRules: RatingRules): Projections {
  // Un match garde le nom que son équipe portait ; tout ce qui suit lit l'actuel (ADR 0068).
  const facts = withOfficialChampions(withCurrentTeams(recorded, recorded));
  const rules = rulesInForce(facts, originRules);
  const editions = editionsInOrder(facts);
  const played = chronological(facts, editions, rules);
  const seasonRatings = projectSeasonRatings(played);
  const timeline = projectTimeline(played, facts.publications);
  const editionStandings = projectEditionStandings(played, editions, facts);

  return {
    seasonRatings,
    editionHistory: projectEditionHistory(played, editions),
    editionStandings,
    recaps: projectRecaps(facts, rules),
    timeline,
    seasonRewards: projectSeasonRewards(facts, played, seasonRatings, timeline),
    seasonReviews: projectSeasonReviews(facts, seasonRatings, timeline),
    patchNoteShifts: projectPatchNoteShifts(facts, originRules),
    badges: projectBadges(editions, played, editionStandings, facts.teams),
    scheduledMatchResults: scheduledMatchResults(facts),
  };
}

/** Ces faits, chaque champion sous son nom officiel : ses écritures comptent ensemble (ADR 0071). */
const withOfficialChampions = (facts: Facts): Facts => ({
  ...facts,
  performances: facts.performances.map((p) => ({ ...p, champion: championName(p.champion) })),
});

function projectEditionHistory(
  played: readonly Played[],
  editions: readonly EditionFact[],
): EditionHistoryEntry[] {
  const career = new Map<string, Performance[]>();
  const byEdition = Map.groupBy(played, (p) => p.edition.id);

  return editions.flatMap((edition) => {
    const editionPlayed = byEdition.get(edition.id) ?? [];
    const byPlayer = Map.groupBy(editionPlayed, (p) => p.fact.playerId);
    return [...byPlayer]
      .sort(([a], [b]) => compareStrings(a, b))
      .map(([playerId, own]) => {
        const sofar = [
          ...(career.get(playerId) ?? []),
          ...own.filter((p) => p.counts).map((p) => p.performance),
        ];
        career.set(playerId, sofar);
        const stats = computePlayerStats(own.map((p) => p.performance));
        return {
          playerId,
          editionId: edition.id,
          careerRating: computeRating(sofar).rating,
          result: stats.wins > stats.games / 2 ? ('win' as const) : ('loss' as const),
          stats,
        };
      });
  });
}

function projectEditionStandings(
  played: readonly Played[],
  editions: readonly EditionFact[],
  facts: Facts,
): EditionStandings[] {
  const nicknameOf = nicknamesOf(facts);
  const byEdition = Map.groupBy(played, (p) => p.edition.id);

  return editions.flatMap((edition) => {
    const editionPlayed = byEdition.get(edition.id);
    if (!editionPlayed) return [];
    // Les objets MatchFact sont partagés : on peut regrouper par référence.
    const byMatch = Map.groupBy(editionPlayed, (p) => p.match);
    const event: EventFacts = {
      matches: [...byMatch].map(([match, matchPlayed]) => {
        return {
          winnerTeam: match.winnerTeam,
          durationMinutes: match.durationSeconds / 60,
          ...(match.mvpPlayerId !== undefined && { mvpPlayerId: match.mvpPlayerId }),
          performances: matchPlayed.map(({ fact, performance }) => ({
            playerId: fact.playerId,
            team: fact.team,
            role: fact.role,
            champion: fact.champion,
            result: fact.result,
            kills: fact.kills,
            deaths: fact.deaths,
            assists: fact.assists,
            gpm: performance.gpm,
          })),
        };
      }),
      ...(edition.eventMvpPlayerId !== undefined && { eventMvpPlayerId: edition.eventMvpPlayerId }),
      ...(edition.scoring !== undefined && { scoring: edition.scoring }),
    };
    return [{ editionId: edition.id, rows: computeEventStandings(event, nicknameOf) }];
  });
}
