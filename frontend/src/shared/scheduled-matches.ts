import {
  compareScheduledMatches,
  forfeitWinner,
  parisTime,
  type ScheduledMatchRuling,
} from '@arrakis/backend/domain';
import { useDateText } from './i18n/date-text.ts';
import type { ListedMatch } from './matchup/rows.ts';
import { todayInParis } from './today.ts';

/** Une équipe d'un match à venir : toujours une équipe permanente. */
export interface ScheduledTeam {
  readonly id: string;
  readonly tag: string;
  readonly name: string;
}

/** Un match à venir (glossaire) qu'aucun match publié n'a joué (vue `scheduled_matches_view`). */
export interface ScheduledMatch {
  readonly scheduledMatchId: string;
  readonly editionId: string;
  readonly matchday: number;
  /** L'instant ISO de son coup d'envoi. */
  readonly startsAt: string;
  readonly teams: readonly [ScheduledTeam, ScheduledTeam];
  /** Annulé, ou perdu par forfait (ADR 0064) ; null s'il reste à jouer. */
  readonly ruling: ScheduledMatchRuling | null;
}

/** Ceux qui restent à jouer : ni annulés, ni perdus par forfait (ADR 0064). */
export const leftToPlay = (matches: readonly ScheduledMatch[]): readonly ScheduledMatch[] =>
  matches.filter(({ ruling }) => ruling === null);

/** L'équipe forfait et celle qui gagne ; null si ce match n'est pas perdu par forfait. */
export function forfeitOf({ teams, ruling }: Pick<ScheduledMatch, 'teams' | 'ruling'>): {
  readonly loser: ScheduledTeam;
  readonly winner: ScheduledTeam;
} | null {
  if (ruling?.kind !== 'forfeit') return null;
  const winner = forfeitWinner(teams, ruling.teamId);
  return { winner, loser: forfeitWinner(teams, winner.id) };
}

/** L'ordre du domaine : du plus proche au plus lointain. */
export const compareScheduled = (a: ScheduledMatch, b: ScheduledMatch): number =>
  compareScheduledMatches({ ...a, id: a.scheduledMatchId }, { ...b, id: b.scheduledMatchId });

/**
 * Le prochain match (glossaire) : le premier encore à jouer dont le jour, à Paris, n'est pas
 * passé. Un match commencé le reste donc jusqu'à minuit. Null s'il n'y en a pas.
 */
export const nextScheduledMatch = (
  matches: readonly ScheduledMatch[],
  now: Date = new Date(),
): ScheduledMatch | null => {
  const today = todayInParis(now);
  const left = leftToPlay(matches).filter(({ startsAt }) => parisTime(startsAt).date >= today);
  return left.toSorted(compareScheduled)[0] ?? null;
};

/**
 * La journée en cours d'une ligue (glossaire) : celle de son prochain match ; sans prochain
 * match, la dernière jouée. Null si on ne connaît ni l'une ni l'autre.
 */
export function currentMatchday(
  next: ScheduledMatch | null,
  played: readonly Pick<ListedMatch, 'matchday'>[],
): number | null {
  if (next !== null) return next.matchday;
  const matchdays = played.flatMap(({ matchday }) => matchday ?? []);
  return matchdays.length === 0 ? null : Math.max(...matchdays);
}

/** Écrit un coup d'envoi à l'heure de Paris : « ven. 18 déc., 21:00 ». */
export function useKickoffText(): (startsAt: string) => string {
  const writeDate = useDateText(todayInParis());
  return (startsAt) => {
    const { date, time } = parisTime(startsAt);
    return `${writeDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
  };
}
