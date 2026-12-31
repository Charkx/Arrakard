import { LEADERBOARD_MIN_GAMES } from '../leaderboard/leaderboard.ts';
import { computeTotals, exactKda, toTenth, type ResultLine } from '../stats/stats.ts';
import { longestWinRun } from '../stats/win-streak.ts';
import { inPlayingOrder, type StoryGame } from './story.ts';

/** Le plus de victoires de suite (glossaire). */
export const longestWinStreak = (games: readonly StoryGame[]): number =>
  longestWinRun(inPlayingOrder(games).map(({ result }) => result));

/** Les chiffres d'un joueur dans une saison. */
export interface RecordSeason {
  readonly seasonId: string;
  readonly games: number;
  readonly winrate: number;
  /** Au dixième, depuis sa valeur exacte (ADR 0085). */
  readonly kda: number;
  /** La plus haute note de sa frise dans la saison ; undefined si elle ne se lit pas. */
  readonly bestRating: number | undefined;
  /** Son rang au classement ; null s'il n'est pas classé, undefined si le classement ne se lit pas. */
  readonly rank: number | null | undefined;
}

/** La plus haute de ces notes ; undefined sans note : ce n'est pas zéro. */
export const bestRating = (ratings: readonly number[]): number | undefined =>
  ratings.length === 0 ? undefined : Math.max(...ratings);

/** Les chiffres d'une saison, d'après ses parties, les notes de sa frise et son rang. */
export function recordSeason({
  seasonId,
  games,
  ratings,
  rank,
}: Pick<RecordSeason, 'seasonId' | 'rank'> & {
  readonly games: readonly ResultLine[];
  readonly ratings: readonly number[];
}): RecordSeason {
  const totals = computeTotals(games);
  return {
    seasonId,
    games: totals.games,
    winrate: totals.winrate,
    kda: toTenth(exactKda(totals)),
    bestRating: bestRating(ratings),
    rank,
  };
}

/** Un record, et la saison d'où il vient. */
export interface SeasonBest {
  readonly seasonId: string;
  readonly value: number;
}

export type PlayerRecords = Readonly<
  Record<'bestRating' | 'rank' | 'winrate' | 'kda', SeasonBest | null>
>;

/**
 * Les records d'un joueur (glossaire), d'après ses saisons de la première à la dernière ; null s'il
 * n'en a aucune qui compte, ou si le chiffre d'une d'elles ne se lit pas : le vrai record y est
 * peut-être. À égalité, la première garde le record.
 */
export function playerRecords(seasons: readonly RecordSeason[]): PlayerRecords {
  const counted = seasons.filter(({ games }) => games >= LEADERBOARD_MIN_GAMES);
  const best = (
    valueOf: (season: RecordSeason) => number | null | undefined,
    isBetter: (a: number, b: number) => boolean = (a, b) => a > b,
  ): SeasonBest | null => {
    if (counted.some((season) => valueOf(season) === undefined)) return null;
    return counted.reduce<SeasonBest | null>((record, season) => {
      const value = valueOf(season) ?? null;
      if (value === null || (record !== null && !isBetter(value, record.value))) return record;
      return { seasonId: season.seasonId, value };
    }, null);
  };
  return {
    bestRating: best((season) => season.bestRating),
    rank: best(
      (season) => season.rank,
      (a, b) => a < b,
    ),
    winrate: best((season) => season.winrate),
    kda: best((season) => season.kda),
  };
}
