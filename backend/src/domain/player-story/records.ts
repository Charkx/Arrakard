import { LEADERBOARD_MIN_GAMES } from '../leaderboard/leaderboard.ts';
import { inPlayingOrder, type StoryGame } from './story.ts';

/** Le plus de victoires de suite (glossaire). */
export function longestWinStreak(games: readonly StoryGame[]): number {
  let run = 0;
  return inPlayingOrder(games).reduce((longest, { result }) => {
    run = result === 'win' ? run + 1 : 0;
    return Math.max(longest, run);
  }, 0);
}

/** Les chiffres d'un joueur dans une saison. */
export interface SeasonFigures {
  readonly seasonId: string;
  readonly games: number;
  readonly winrate: number;
  readonly kda: number;
  /** La plus haute note de sa frise dans la saison. */
  readonly bestRating: number;
  /** Son rang au classement ; null s'il n'est pas classé. */
  readonly rank: number | null;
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
 * n'en a aucune qui compte. À égalité, la première garde le record.
 */
export function playerRecords(seasons: readonly SeasonFigures[]): PlayerRecords {
  const counted = seasons.filter(({ games }) => games >= LEADERBOARD_MIN_GAMES);
  const best = (
    valueOf: (season: SeasonFigures) => number | null,
    isBetter: (a: number, b: number) => boolean = (a, b) => a > b,
  ): SeasonBest | null =>
    counted.reduce<SeasonBest | null>((record, season) => {
      const value = valueOf(season);
      if (value === null || (record !== null && !isBetter(value, record.value))) return record;
      return { seasonId: season.seasonId, value };
    }, null);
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
