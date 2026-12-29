import {
  toSeries,
  winsNeeded,
  type BestOf,
  type EditionType,
  type Matchup,
  type PlayedSeries,
  type Round,
  type SeriesGame,
} from '@arrakis/backend/domain';
import type { ScoredMatch } from '../final-score.ts';
import { permanentTeam, type TeamWithColor } from '../identity/team-colors.ts';

/** Une manche, chaque équipe permanente sous son tag, et le match dont elle vient. */
type TaggedGame<M> = SeriesGame & { readonly match: M };

/**
 * Les séries d'une édition (`toSeries`). Le tag est unique : une équipe permanente écrite par son
 * nom puis par son tag reste la même.
 */
export function seriesOf<M extends ScoredMatch>(
  type: EditionType,
  matches: readonly M[],
  teams: readonly TeamWithColor[],
): PlayedSeries<TaggedGame<M>>[] {
  const tagOf = (team: string) => permanentTeam(teams, team)?.tag ?? team;
  return toSeries(
    type,
    matches.map((match) => ({
      match,
      matchNumber: match.matchNumber,
      winnerTeam: tagOf(match.winnerTeam),
      teams: [tagOf(match.teamA), tagOf(match.teamB)] as const,
      isFinal: match.isFinal,
      matchday: match.matchday,
      series: match.series,
    })),
  );
}

/** Une ligne de la page d'une édition : une série, son score et ses manches. */
export interface SeriesRow<M extends ScoredMatch> {
  readonly score: {
    /** Telles que la première manche les écrit. */
    readonly teams: Matchup;
    readonly wins: readonly [number, number];
    readonly winner: 0 | 1 | null;
  };
  readonly round: Round | null;
  readonly matchday: number | null;
  /** Null pour d'anciens matchs dont aucune équipe n'a assez de manches : on ne le devine pas. */
  readonly bestOf: BestOf | null;
  readonly games: readonly M[];
}

/** Une ligne par série d'une édition, dans l'ordre où elles ont commencé. */
export const seriesRows = <M extends ScoredMatch>(
  type: EditionType,
  matches: readonly M[],
  teams: readonly TeamWithColor[],
): SeriesRow<M>[] =>
  seriesOf(type, matches, teams).map(({ id, round, matchday, bestOf, wins, winner, ...series }) => {
    const games = series.games.map(({ match }) => match);
    const [first] = games;
    const isWon = Math.max(...wins) >= winsNeeded(bestOf);
    return {
      score: {
        teams: first === undefined ? series.teams : [first.teamA, first.teamB],
        wins,
        winner,
      },
      round,
      matchday,
      bestOf: id !== null || isWon ? bestOf : null,
      games,
    };
  });
