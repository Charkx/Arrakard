import {
  parseScoring,
  type BestOf,
  type EditionType,
  type Facts,
  type Prestige,
  type PublicationFact,
  type RatingRulesName,
  type Role,
  type Round,
  type ScheduledMatchRuling,
  type SeasonRewardRules,
  type SeriesFact,
  type TeamFact,
} from '../domain/index.ts';
import type { SeasonStatus } from './seasons.ts';

/**
 * Les faits tels qu'une base les range : une propriété par colonne SQL, et
 * seulement les colonnes qui portent un fait de jeu, celles que `project()` lit.
 */
export interface FactRows {
  readonly seasons: readonly SeasonRow[];
  readonly editions: readonly EditionRow[];
  readonly matches: readonly MatchRow[];
  readonly performances: readonly PerformanceRow[];
  readonly players: readonly PlayerRow[];
  readonly publications: readonly PublicationRow[];
  readonly patch_notes: readonly PatchNoteRow[];
  /** Les participants des éditions non archivées. */
  readonly edition_participants: readonly EditionParticipantRow[];
  readonly teams: readonly TeamRow[];
  readonly scheduled_matches: readonly ScheduledMatchRow[];
}

export interface SeasonRow {
  readonly id: string;
  readonly status: SeasonStatus;
  /** Null si elle est ouverte, ou clôturée avant qu'on note l'heure (v1). */
  readonly closed_at: Date | null;
  /** Null si elle est ouverte, ou clôturée avant l'ADR 0083. */
  readonly reward_rules: SeasonRewardRules | null;
}

export interface EditionRow {
  readonly id: string;
  readonly type: EditionType;
  readonly date: string;
  /** null : édition hors saison, qui ne compte dans aucune note de saison. */
  readonly season_id: string | null;
  readonly prestige: Prestige;
  readonly event_mvp_player_id: string | null;
  /** Du JSON libre, contrôlé par `parseScoring` ; null : le barème officiel. */
  readonly scoring: unknown;
  /** La victoire déclarée d'un événement externe ; null si l'admin n'a rien dit. */
  readonly arrakis_won: boolean | null;
}

export interface EditionParticipantRow {
  readonly edition_id: string;
  readonly player_id: string;
}

export interface MatchRow {
  readonly id: string;
  readonly edition_id: string;
  readonly match_number: number;
  readonly winner_team: string;
  readonly duration_seconds: number;
  readonly is_final: boolean;
  readonly mvp_player_id: string | null;
  /** La journée que la v1 a écrite sur le match. */
  readonly matchday?: number | null;
  /** Sa série et ce que l'admin en a dit ; null s'il n'en a pas (ADR 0074). */
  readonly series_id?: string | null;
  readonly series_round?: Round | null;
  readonly series_matchday?: number | null;
  readonly best_of?: BestOf | null;
}

export interface PerformanceRow {
  readonly match_id: string;
  readonly line: number;
  readonly side: 'A' | 'B';
  readonly player_id: string;
  readonly team: string;
  readonly role: Role;
  readonly champion: string;
  readonly result: 'win' | 'loss';
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
  readonly gold: number;
}

export interface PlayerRow {
  readonly id: string;
  readonly nickname: string;
}

export interface PublicationRow {
  readonly id: string;
  readonly edition_id: string;
  readonly published_at: Date;
  readonly match_ids: readonly string[];
  readonly designates_event_mvp: boolean;
}

export interface PatchNoteRow {
  readonly id: string;
  readonly published_at: Date;
  readonly rules: RatingRulesName;
  readonly season_id: string | null;
}

export interface TeamRow {
  readonly id: string;
  readonly tag: string;
  readonly name: string;
  readonly archived_at: Date | null;
  readonly former_tags: readonly string[];
  readonly former_names: readonly string[];
}

export interface ScheduledMatchRow {
  readonly id: string;
  readonly edition_id: string;
  readonly matchday: number;
  readonly team_a_id: string;
  readonly team_b_id: string;
  readonly starts_at: Date;
  /** L'instant de sa première saisie. */
  readonly created_at: Date;
  readonly cancelled: boolean;
  /** L'équipe qui le perd par forfait ; jamais en plus de `cancelled`. */
  readonly forfeit_team_id: string | null;
}

/** Ce que ces deux colonnes disent d'un match à venir (ADR 0064) ; null s'il n'est pas tranché. */
export function rulingOf({
  cancelled,
  forfeit_team_id: teamId,
}: Pick<ScheduledMatchRow, 'cancelled' | 'forfeit_team_id'>): ScheduledMatchRuling | null {
  if (cancelled) return { kind: 'cancelled' };
  return teamId === null ? null : { kind: 'forfeit', teamId };
}

/** La série d'une ligne de match, ou null si elle n'en a pas. */
function seriesOfRow(m: MatchRow): SeriesFact | null {
  if (m.series_id == null || m.best_of == null) return null;
  return {
    id: m.series_id,
    round: m.series_round ?? null,
    matchday: m.series_matchday ?? null,
    bestOf: m.best_of,
  };
}

/** Les lignes vues comme faits du domaine, pour `project()`. */
export function toFacts(rows: FactRows): Facts {
  const participantsOf = Map.groupBy(rows.edition_participants, (p) => p.edition_id);
  return {
    seasons: rows.seasons.map((s) => ({
      id: s.id,
      ...(s.status === 'closed' && { closedAt: s.closed_at?.toISOString() ?? null }),
      ...(s.reward_rules !== null && { rewardRules: s.reward_rules }),
    })),
    editions: rows.editions.map((e) => {
      const scoring = parseScoring(e.scoring);
      const participants = participantsOf.get(e.id);
      return {
        id: e.id,
        type: e.type,
        date: e.date,
        seasonId: e.season_id,
        prestige: e.prestige,
        ...(e.event_mvp_player_id === null ? {} : { eventMvpPlayerId: e.event_mvp_player_id }),
        ...(scoring && { scoring }),
        ...(participants && { participantIds: participants.map((p) => p.player_id) }),
        ...(e.arrakis_won !== null && { arrakisWon: e.arrakis_won }),
      };
    }),
    matches: rows.matches.map((m) => {
      const series = seriesOfRow(m);
      return {
        id: m.id,
        editionId: m.edition_id,
        matchNumber: m.match_number,
        winnerTeam: m.winner_team,
        durationSeconds: m.duration_seconds,
        ...(m.is_final && { isFinal: true }),
        ...(m.mvp_player_id !== null && { mvpPlayerId: m.mvp_player_id }),
        ...(m.matchday != null && { matchday: m.matchday }),
        ...(series && { series }),
      };
    }),
    performances: rows.performances.map((p) => ({
      matchId: p.match_id,
      line: p.line,
      side: p.side,
      playerId: p.player_id,
      team: p.team,
      role: p.role,
      champion: p.champion,
      result: p.result,
      kills: p.kills,
      deaths: p.deaths,
      assists: p.assists,
      gold: p.gold,
    })),
    players: rows.players.map((p) => ({ id: p.id, nickname: p.nickname })),
    publications: rows.publications.map(toPublicationFact),
    patchNotes: rows.patch_notes.map((n) => ({
      id: n.id,
      publishedAt: n.published_at.toISOString(),
      rules: n.rules,
      seasonId: n.season_id,
    })),
    teams: rows.teams.map(toTeamFact),
    scheduledMatches: rows.scheduled_matches.map((s) => {
      const ruling = rulingOf(s);
      return {
        id: s.id,
        editionId: s.edition_id,
        matchday: s.matchday,
        teamIds: [s.team_a_id, s.team_b_id],
        startsAt: s.starts_at.toISOString(),
        enteredAt: s.created_at.toISOString(),
        ...(ruling && { ruling }),
      };
    }),
  };
}

/** Une ligne de `teams` vue comme fait du domaine. */
export const toTeamFact = (t: TeamRow): TeamFact => ({
  id: t.id,
  tag: t.tag,
  name: t.name,
  archived: t.archived_at !== null,
  formerTags: t.former_tags,
  formerNames: t.former_names,
});

/** Une ligne de `publications` vue comme fait du domaine. */
export const toPublicationFact = (p: PublicationRow): PublicationFact => ({
  id: p.id,
  editionId: p.edition_id,
  publishedAt: p.published_at.toISOString(),
  matchIds: p.match_ids,
  ...(p.designates_event_mvp && { designatesEventMvp: true }),
});
