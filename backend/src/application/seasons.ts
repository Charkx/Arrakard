import type { SeasonRewardRules } from '../domain/index.ts';
import { CommandRejected } from './command.ts';

/** Ouverte (la saison active) ou clôturée (ADR 0014). */
export type SeasonStatus = 'open' | 'closed';

/** Ce qu'une commande lit d'une saison. */
export interface SeasonState {
  readonly status: SeasonStatus;
  /** Date ISO (AAAA-MM-JJ) de son ouverture, ou null si on ne la connaît pas. */
  readonly startDate: string | null;
}

/** Une nouvelle saison. */
export interface NewSeason {
  readonly name: string;
  readonly year: number;
  /** Date ISO (AAAA-MM-JJ) de son ouverture. */
  readonly startDate: string;
  /** Date ISO de sa fin prévue (glossaire), ou null. */
  readonly plannedEndDate: string | null;
}

/** Ce qu'une saison garde de sa clôture. */
export interface SeasonClosing {
  /** Date ISO (AAAA-MM-JJ). */
  readonly endDate: string;
  /** Instant ISO : il dit quelle formule elle garde (ADR 0060). */
  readonly closedAt: string;
  /** La règle de ses récompenses (ADR 0083). */
  readonly rewardRules: SeasonRewardRules;
}

/** Lit et écrit les saisons d'une organisation. */
export interface SeasonRepository {
  /** La saison de cette organisation, ou `undefined` si elle n'y est pas. */
  find(organizationId: string, seasonId: string): Promise<SeasonState | undefined>;
  /** La saison active (ouverte) de l'organisation, s'il y en a une. */
  activeSeasonId(organizationId: string): Promise<string | undefined>;
  /** Une saison de ce nom existe-t-elle déjà dans l'organisation ? */
  nameTaken(organizationId: string, name: string): Promise<boolean>;
  /** Crée la saison, ouverte, et rend son identifiant. */
  open(organizationId: string, season: NewSeason): Promise<string>;
  /** La clôture : la saison garde ces valeurs. */
  close(organizationId: string, seasonId: string, closing: SeasonClosing): Promise<void>;
  /** Remplace sa fin prévue (date ISO, ou null pour l'effacer). */
  planEnd(organizationId: string, seasonId: string, plannedEndDate: string | null): Promise<void>;
}

/**
 * Refuse une fin prévue antérieure à l'ouverture de la saison. Une fin prévue
 * déjà passée est acceptée : elle ne clôt rien (seul `closeSeason` clôt).
 */
export function rejectPlannedEndBeforeStart(
  startDate: string | null,
  plannedEndDate: string | null,
): void {
  if (startDate !== null && plannedEndDate !== null && plannedEndDate < startDate) {
    throw new CommandRejected(
      'conflict',
      `La fin prévue (${plannedEndDate}) précède l’ouverture de la saison (${startDate}).`,
    );
  }
}

/** Le jour qu'il est à Paris (AAAA-MM-JJ) à cet instant ISO : le jour d'Arrakis. */
export function dayInParis(instant: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(instant));
}
