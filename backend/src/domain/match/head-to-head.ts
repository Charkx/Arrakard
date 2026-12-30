import type { EditionType, MatchFact } from '../facts.ts';
import { compareStrings } from '../projection/played.ts';
import { toSeries, type PlayedSeries, type SeriesGame } from '../series/series.ts';

/** Un match publié d'une équipe permanente, vu par elle. */
export interface TeamMatchFact extends Pick<MatchFact, 'matchNumber' | 'editionId' | 'series'> {
  readonly matchId: string;
  readonly isFinal: boolean;
  readonly matchday: number | null;
  readonly editionName: string;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
  readonly editionType: EditionType;
  /** Cette équipe l'a-t-elle gagné ? */
  readonly won: boolean;
}

/** Une série déjà jouée ; les manches gagnées sont dans l'ordre des équipes demandées. */
export interface PastMatchup
  extends
    Pick<TeamMatchFact, 'editionId' | 'editionName' | 'editionDate' | 'editionType'>,
    Pick<PlayedSeries, 'round' | 'matchday' | 'wins' | 'winner'> {}

/** Les confrontations de deux équipes (glossaire). */
export interface HeadToHead {
  /** Aucun match entre elles : la page le dit. */
  readonly neverMet: boolean;
  /** Les séries gagnées par chaque équipe. */
  readonly wins: readonly [number, number];
  /** De la plus récente à la plus ancienne. */
  readonly matchups: readonly PastMatchup[];
}

/**
 * Les séries jouées entre deux équipes, à partir des matchs de chacune : un match présent des deux
 * côtés les a opposées. Aucun nom n'est comparé ici, car un match peut écrire une équipe par son tag
 * ou par son nom. Une série inachevée est montrée, mais personne ne l'a gagnée (ADR 0074).
 */
export function headToHead(
  matchesOfA: readonly TeamMatchFact[],
  matchesOfB: readonly TeamMatchFact[],
): HeadToHead {
  const playedByB = new Set(matchesOfB.map(({ matchId }) => matchId));
  const shared = matchesOfA.filter(({ matchId }) => playedByB.has(matchId));
  const matchups = [...Map.groupBy(shared, ({ editionId }) => editionId).values()]
    .sort(([a], [b]) => (a && b ? compareLatestEditionFirst(a, b) : 0))
    .flatMap((played) => {
      const [edition] = played;
      if (edition === undefined) return [];
      const { editionId, editionName, editionDate, editionType } = edition;
      return toSeries(editionType, played.map(toGame))
        .toReversed()
        .map(({ round, matchday, wins, winner }): PastMatchup => ({
          editionId,
          editionName,
          editionDate,
          editionType,
          round,
          matchday,
          wins,
          winner,
        }));
    });
  const wonBy = (side: 0 | 1) => matchups.filter(({ winner }) => winner === side).length;
  return { neverMet: shared.length === 0, wins: [wonBy(0), wonBy(1)], matchups };
}

const compareLatestEditionFirst = (a: TeamMatchFact, b: TeamMatchFact): number =>
  compareStrings(b.editionDate, a.editionDate) || compareStrings(a.editionId, b.editionId);

/** L'équipe A est toujours à gauche, quel que soit son côté dans le match. */
const toGame = ({ matchNumber, won, isFinal, matchday, series }: TeamMatchFact): SeriesGame => ({
  matchNumber,
  winnerTeam: won ? 'A' : 'B',
  teams: ['A', 'B'],
  isFinal,
  matchday,
  series,
});
