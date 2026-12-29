import {
  matchupScore,
  type MatchFact,
  type MatchupScore,
  type SeriesFact,
} from '@arrakis/backend/domain';

/** Un match publié, avec ses deux équipes : de quoi compter les manches. */
export interface ScoredMatch extends Pick<MatchFact, 'matchNumber' | 'winnerTeam'> {
  readonly isFinal: boolean;
  readonly teamA: string;
  readonly teamB: string;
  /** Sa journée, si on la connaît. */
  readonly matchday?: number | null;
  /** Sa série saisie ; absente d'un ancien match, ou d'une base sans les séries (ADR 0074). */
  readonly series?: SeriesFact;
}

/** Le résultat de la finale d'une édition, vainqueur d'abord. */
export interface FinalScore {
  readonly winner: string;
  readonly loser: string;
  readonly wins: number;
  readonly losses: number;
}

/** Le score de ces manches (`matchupScore`) ; null si elles n'opposent pas les mêmes équipes. */
export const scoreOf = (games: readonly ScoredMatch[]): MatchupScore | null =>
  matchupScore(
    games.map(({ matchNumber, winnerTeam, teamA, teamB }) => ({
      matchNumber,
      winnerTeam,
      teams: [teamA, teamB],
    })),
  );

/**
 * Le résultat de la finale parmi les matchs d'une édition ; null sans finale. Null aussi
 * si le vainqueur n'a pas plus de manches que l'autre : il en manque une.
 */
export function finalScore(matches: readonly ScoredMatch[]): FinalScore | null {
  const score = scoreOf(matches.filter((match) => match.isFinal));
  if (score === null) return null;
  const { teams, wins, winner } = score;
  const loser = winner === 0 ? 1 : 0;
  if (wins[winner] <= wins[loser]) return null;
  return { winner: teams[winner], loser: teams[loser], wins: wins[winner], losses: wins[loser] };
}
