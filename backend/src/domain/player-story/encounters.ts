import { countBy, mostFrequent } from '../counting.ts';
import type { PerformanceFact } from '../facts.ts';
import { compareStrings } from '../projection/played.ts';

/** Un des dix joueurs d'un match. */
export type LineupLine = Pick<PerformanceFact, 'matchId' | 'side' | 'playerId' | 'role' | 'result'>;

/** Une rencontre (glossaire). */
export interface Encounter extends Pick<LineupLine, 'playerId' | 'role'> {
  readonly games: number;
  /** Celles que le joueur de la page a gagnées. */
  readonly wins: number;
  readonly losses: number;
}

/** Ceux qu'un joueur a croisés dans ces matchs, à ses côtés et en face. */
export function encounters(
  lines: readonly LineupLine[],
  playerId: string,
): { readonly teammates: Encounter[]; readonly opponents: Encounter[] } {
  const ownLines = new Map(lines.filter((l) => l.playerId === playerId).map((l) => [l.matchId, l]));
  const met = lines.flatMap((line) => {
    const own = ownLines.get(line.matchId);
    return own === undefined || own === line ? [] : [{ line, own }];
  });
  return {
    teammates: count(met.filter(({ line, own }) => line.side === own.side)),
    opponents: count(
      met.filter(({ line, own }) => line.side !== own.side && line.role === own.role),
    ),
  };
}

/** Un joueur croisé dans un match, et ce que le joueur de la page y a fait. */
interface Met {
  readonly line: LineupLine;
  readonly own: LineupLine;
}

/** Une rencontre par joueur : les plus fréquentes d'abord, puis les plus gagnées. */
const count = (met: readonly Met[]): Encounter[] =>
  [...Map.groupBy(met, ({ line }) => line.playerId)]
    .map(([playerId, together]) => {
      const wins = together.filter(({ own }) => own.result === 'win').length;
      return {
        playerId,
        role: mostFrequent(countBy(together.map(({ line }) => line.role))),
        games: together.length,
        wins,
        losses: together.length - wins,
      };
    })
    .sort((a, b) => b.games - a.games || b.wins - a.wins || compareStrings(a.playerId, b.playerId));
