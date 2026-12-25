import { compareScheduledMatches, parisTime } from '@arrakis/backend/domain';
import { useDateText } from './i18n/date-text.ts';
import type { ListedMatch } from './matchup/rows.ts';
import { todayInParis } from './today.ts';

/** Une équipe d'un match à venir : toujours une équipe permanente. */
export interface ScheduledTeam {
  readonly id: string;
  readonly tag: string;
  readonly name: string;
}

/** Un match à venir (glossaire) qui reste à jouer (vue `scheduled_matches_view`). */
export interface ScheduledMatch {
  readonly scheduledMatchId: string;
  readonly editionId: string;
  readonly matchday: number;
  /** L'instant ISO de son coup d'envoi. */
  readonly startsAt: string;
  readonly teams: readonly [ScheduledTeam, ScheduledTeam];
}

/** L'ordre du domaine : du plus proche au plus lointain. */
export const compareScheduled = (a: ScheduledMatch, b: ScheduledMatch): number =>
  compareScheduledMatches({ ...a, id: a.scheduledMatchId }, { ...b, id: b.scheduledMatchId });

/**
 * Le prochain match (glossaire) : le premier dont le jour, à Paris, n'est pas passé. Un match
 * commencé le reste donc jusqu'à minuit. Null s'il n'y en a pas.
 */
export const nextScheduledMatch = (
  matches: readonly ScheduledMatch[],
  now: Date = new Date(),
): ScheduledMatch | null => {
  const today = todayInParis(now);
  const left = matches.filter(({ startsAt }) => parisTime(startsAt).date >= today);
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
