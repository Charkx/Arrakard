import type { MatchupScore } from '@arrakis/backend/domain';
import { scoreOf, type ScoredMatch } from '../final-score.ts';

/** Un match publié et sa journée. */
export interface ListedMatch extends ScoredMatch {
  readonly matchday: number | null;
}

/** Une affiche : un match, ou toutes les manches de la finale. */
export interface MatchupRow<M extends ListedMatch> {
  readonly score: MatchupScore;
  readonly isFinal: boolean;
  /** Celle du match, ou de la dernière manche. */
  readonly matchday: number | null;
  readonly games: readonly M[];
}

/**
 * Une ligne par match d'une édition, dans l'ordre reçu. Les manches de la finale
 * n'en font qu'une, à la place de la dernière ; des manches qui n'opposent pas les
 * mêmes équipes (données d'avant l'ADR 0047) restent séparées.
 */
export function toRows<M extends ListedMatch>(matches: readonly M[]): MatchupRow<M>[] {
  const finalGames = matches.filter((match) => match.isFinal);
  const final = toRow(finalGames);
  return matches.flatMap((match) => {
    if (!match.isFinal || final === null) return toRow([match]) ?? [];
    return match === finalGames.at(-1) ? final : [];
  });
}

function toRow<M extends ListedMatch>(games: readonly M[]): MatchupRow<M> | null {
  const score = scoreOf(games);
  const last = games.at(-1);
  if (score === null || last === undefined) return null;
  return { score, isFinal: last.isFinal, matchday: last.matchday, games };
}
