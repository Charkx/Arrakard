import type { MatchResult, Role } from './performance.ts';
import type { RatingRulesName } from './rating/rules.ts';
import type { BestOf, Round } from './series/series.ts';
import type { ScoringRules } from './standings/event-standings.ts';
import type { NamedPermanentTeam } from './team/permanent.ts';

/** Faits : ce qui a été saisi. Seules les commandes les écrivent (ADR 0003). */

export type EditionType =
  | 'league_div1'
  | 'league_div2'
  | 'inhouse'
  | 'tournament'
  | 'lan'
  | 'external_lan'
  | 'external_event';

export type Prestige = 'normal' | 'premium' | 'championship';

/** Période de compétition : une note ne compte que les matchs d'une saison (ADR 0014). */
export interface SeasonFact {
  readonly id: string;
  /**
   * Instant ISO de sa clôture : elle garde la formule en vigueur à ce moment (ADR 0060).
   * Absent : elle est ouverte. Null : clôturée avant qu'on note l'heure, donc avant toute
   * note de patch.
   */
  readonly closedAt?: string | null;
  /**
   * La règle des récompenses gardée à sa clôture (ADR 0083). Absente d'une saison close avant
   * cette règle : un joueur peut y en cumuler plusieurs, pour toujours.
   */
  readonly rewardRules?: SeasonRewardRules;
}

/** Une personne ne reçoit qu'une récompense par saison, sans compter le duo (ADR 0083). */
export type SeasonRewardRules = 'onePerPlayer';

export interface EditionFact {
  readonly id: string;
  readonly type: EditionType;
  /** Date ISO (AAAA-MM-JJ). */
  readonly date: string;
  /** Saison de l'édition ; null si elle est hors saison et ne compte dans aucune note de saison. */
  readonly seasonId: string | null;
  /** Prestige saisi (règles v1). */
  readonly prestige: Prestige;
  /** Exception au multiplicateur du type (règles E1), toujours justifiée. */
  readonly weightOverride?: { readonly multiplier: number; readonly reason: string };
  readonly eventMvpPlayerId?: string;
  readonly scoring?: ScoringRules;
  /** Les participants saisis d'un événement externe, qui n'a pas de match. Absent : aucun. */
  readonly participantIds?: readonly string[];
  /** La victoire que l'admin déclare pour un événement externe. */
  readonly arrakisWon?: boolean;
}

/**
 * Une série saisie (glossaire, ADR 0074). Son score, son vainqueur et ses équipes se lisent dans
 * ses manches (`toSeries`).
 */
export interface SeriesFact {
  readonly id: string;
  /** Son tour dans la phase finale ; null en dehors. */
  readonly round: Round | null;
  /** Sa journée, dans une ligue ; null si l'admin ne l'a pas dite. */
  readonly matchday: number | null;
  readonly bestOf: BestOf;
}

export interface MatchFact {
  readonly id: string;
  readonly editionId: string;
  readonly matchNumber: number;
  readonly winnerTeam: string;
  readonly durationSeconds: number;
  /** Une manche de la finale (glossaire). */
  readonly isFinal?: boolean;
  readonly mvpPlayerId?: string;
  /** La journée que la v1 a écrite sur le match. */
  readonly matchday?: number;
  /** La série dont il est une manche ; absente d'un match saisi sans série (ADR 0074). */
  readonly series?: SeriesFact;
}

export interface PerformanceFact {
  readonly matchId: string;
  /** Position de la ligne de rôle dans le match (0 = TOP … 4 = SUP). */
  readonly line: number;
  readonly side: 'A' | 'B';
  readonly playerId: string;
  readonly team: string;
  readonly role: Role;
  readonly champion: string;
  readonly result: MatchResult;
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
  readonly gold: number;
}

/** Une publication (glossaire) : quels matchs d'une édition sont devenus publics, et quand (ADR 0012). */
export interface PublicationFact {
  readonly id: string;
  readonly editionId: string;
  /** Instant ISO. */
  readonly publishedAt: string;
  readonly matchIds: readonly string[];
  /** Elle a désigné le MVP de soirée de l'édition (ADR 0048). */
  readonly designatesEventMvp?: boolean;
}

/** Une note de patch (glossaire) : quelle formule entre en vigueur, et quand (ADR 0060). */
export interface PatchNoteFact {
  readonly id: string;
  /** Instant ISO. */
  readonly publishedAt: string;
  readonly rules: RatingRulesName;
  /** La saison active à cet instant ; null entre deux saisons. */
  readonly seasonId: string | null;
}

export interface PlayerFact {
  readonly id: string;
  readonly nickname: string;
}

/** Une équipe permanente, telle qu'un match peut la nommer. */
export interface TeamFact extends NamedPermanentTeam {
  readonly id: string;
  /** Les tags et les noms qu'elle a portés : ses anciens matchs les écrivent (ADR 0068). */
  readonly formerTags: readonly string[];
  readonly formerNames: readonly string[];
}

/**
 * Ce qu'un admin a tranché d'un match à venir qui ne se jouera pas (ADR 0064) : il est annulé,
 * ou `teamId`, une de ses deux équipes, le perd par forfait.
 */
export type ScheduledMatchRuling =
  { readonly kind: 'cancelled' } | { readonly kind: 'forfeit'; readonly teamId: string };

/** Un match à venir (glossaire) : une affiche programmée dans une ligue (ADR 0062). */
export interface ScheduledMatchFact {
  readonly id: string;
  readonly editionId: string;
  readonly matchday: number;
  /** Deux équipes permanentes différentes. */
  readonly teamIds: readonly [string, string];
  /** Instant ISO du coup d'envoi. */
  readonly startsAt: string;
  /** Instant ISO de sa première saisie : une correction ne le change pas. */
  readonly enteredAt: string;
  /** Absent : il reste à jouer, ou un match publié l'a joué. */
  readonly ruling?: ScheduledMatchRuling;
}

export interface Facts {
  readonly seasons: readonly SeasonFact[];
  readonly editions: readonly EditionFact[];
  readonly matches: readonly MatchFact[];
  readonly performances: readonly PerformanceFact[];
  readonly players: readonly PlayerFact[];
  readonly publications: readonly PublicationFact[];
  readonly patchNotes: readonly PatchNoteFact[];
  readonly teams: readonly TeamFact[];
  readonly scheduledMatches: readonly ScheduledMatchFact[];
}
