import {
  tagOrText,
  toSeries,
  winsNeeded,
  type BestOf,
  type EditionType,
  type Matchup,
  type NamedPermanentTeam,
  type PlayedSeries,
  type Round,
  type SeriesGame,
} from '@arrakis/backend/domain';
import type { ScoredMatch } from '../final-score.ts';

/** Une manche, chaque équipe permanente sous son tag, et le match dont elle vient. */
type TaggedGame<M> = SeriesGame & { readonly match: M };

/** Les séries d'une édition (`toSeries`), chaque équipe permanente sous son tag. */
export function seriesOf<M extends ScoredMatch>(
  type: EditionType,
  matches: readonly M[],
  teams: readonly NamedPermanentTeam[],
): PlayedSeries<TaggedGame<M>>[] {
  const tagOf = (team: string) => tagOrText(teams, team);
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

/** Une série à afficher : son score et ses manches. */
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
  teams: readonly NamedPermanentTeam[],
): SeriesRow<M>[] =>
  seriesOf(type, matches, teams).map((series) =>
    seriesRow(
      series,
      series.games.map(({ match }) => match),
    ),
  );

/** La ligne d'une série, avec ses manches telles qu'on les affiche. */
export function seriesRow<M extends ScoredMatch>(
  { id, round, matchday, bestOf, teams, wins, winner }: PlayedSeries,
  games: readonly M[],
): SeriesRow<M> {
  const [first] = games;
  const isWon = Math.max(...wins) >= winsNeeded(bestOf);
  return {
    score: { teams: first === undefined ? teams : [first.teamA, first.teamB], wins, winner },
    round,
    matchday,
    bestOf: id !== null || isWon ? bestOf : null,
    games,
  };
}
