import { matchupScore, type MatchupScore } from '../edition/final.ts';
import type { MatchFact } from '../facts.ts';
import { compareStrings } from '../projection/played.ts';

/** Un match publié d'une équipe permanente, vu par elle. */
export interface TeamMatchFact extends Pick<MatchFact, 'matchNumber' | 'editionId'> {
  readonly matchId: string;
  readonly isFinal: boolean;
  readonly matchday: number | null;
  readonly editionName: string;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
  /** Cette équipe l'a-t-elle gagné ? */
  readonly won: boolean;
}

/** Une affiche déjà jouée ; les scores sont dans l'ordre des équipes demandées. */
export interface PastMatchup
  extends
    Pick<TeamMatchFact, 'editionId' | 'editionName' | 'editionDate' | 'matchday' | 'isFinal'>,
    Pick<MatchupScore, 'wins' | 'winner'> {}

/** Les confrontations de deux équipes (glossaire). */
export interface HeadToHead {
  /** Elles ne se sont jamais affrontées : la page le dit. */
  readonly neverMet: boolean;
  /** Les affiches gagnées par chaque équipe. */
  readonly wins: readonly [number, number];
  /** De la plus récente à la plus ancienne. */
  readonly matchups: readonly PastMatchup[];
}

/**
 * Les affiches jouées entre deux équipes, à partir des matchs de chacune : un match
 * présent des deux côtés les a opposées. Aucun nom n'est comparé ici, car un match peut
 * écrire une équipe par son tag ou par son nom. Une finale en plusieurs manches compte
 * une fois.
 */
export function headToHead(
  matchesOfA: readonly TeamMatchFact[],
  matchesOfB: readonly TeamMatchFact[],
): HeadToHead {
  const playedByB = new Set(matchesOfB.map(({ matchId }) => matchId));
  const shared = matchesOfA.filter(({ matchId }) => playedByB.has(matchId));
  const matchups = [
    ...Map.groupBy(shared, (m) => (m.isFinal ? `final:${m.editionId}` : m.matchId)).values(),
  ]
    .map((games) => games.toSorted((a, b) => a.matchNumber - b.matchNumber))
    .flatMap((games) => {
      const last = games.at(-1);
      const score = matchupScore(games.map(toGame));
      return last === undefined || score === null ? [] : [{ last, score }];
    })
    .sort(
      ({ last: a }, { last: b }) =>
        compareStrings(b.editionDate, a.editionDate) ||
        compareStrings(a.editionId, b.editionId) ||
        b.matchNumber - a.matchNumber,
    )
    .map(({ last, score }): PastMatchup => ({
      editionId: last.editionId,
      editionName: last.editionName,
      editionDate: last.editionDate,
      matchday: last.matchday,
      isFinal: last.isFinal,
      wins: score.wins,
      winner: score.winner,
    }));
  const winsOfA = matchups.filter(({ winner }) => winner === 0).length;
  return {
    neverMet: matchups.length === 0,
    wins: [winsOfA, matchups.length - winsOfA],
    matchups,
  };
}

/** L'équipe A est toujours à gauche, quel que soit son côté dans le match. */
const toGame = ({ matchNumber, won }: TeamMatchFact) => ({
  matchNumber,
  winnerTeam: won ? 'A' : 'B',
  teams: ['A', 'B'] as const,
});
