import type { MatchFact, PerformanceFact } from '../facts.ts';
import { teamKey, type MatchEntry } from '../match/entry.ts';
import { compareRoles } from '../performance.ts';

/** L'affiche d'un match : le nom de ses deux équipes. */
export type Matchup = MatchEntry['teams'];

/**
 * Une série, finale comprise, oppose toujours les deux mêmes équipes (ADR 0047,
 * ADR 0074). Rend la première affiche et la première qui n'oppose pas les
 * mêmes équipes, ou null si tout concorde. Ni les côtés, ni la casse, ni les
 * espaces autour du nom ne comptent.
 */
export function matchupConflict(matchups: readonly Matchup[]): readonly [Matchup, Matchup] | null {
  const [first, ...others] = matchups;
  if (first === undefined) return null;
  const other = others.find((matchup) => keyOf(matchup) !== keyOf(first));
  return other === undefined ? null : [first, other];
}

const keyOf = (matchup: Matchup): string => JSON.stringify(matchup.map(teamKey).sort());

/** Ce qu'un match dit de la finale de son édition. */
export type FinalGame = Pick<MatchFact, 'matchNumber' | 'winnerTeam' | 'isFinal'>;

/** La dernière manche de la finale : celle qui fait le vainqueur. */
const lastFinalGame = <M extends FinalGame>(matches: readonly M[]): M | undefined =>
  matches
    .filter((m) => m.isFinal === true)
    .toSorted((a, b) => a.matchNumber - b.matchNumber)
    .at(-1);

/**
 * Le vainqueur d'une édition (glossaire) : l'équipe qui gagne sa finale. Une
 * finale en plusieurs manches se gagne à la dernière.
 */
export function editionWinner(matches: readonly FinalGame[]): string | null {
  return lastFinalGame(matches)?.winnerTeam ?? null;
}

/**
 * L'équipe championne (glossaire) : les joueurs du vainqueur dans la dernière
 * manche de la finale, de TOP à SUP. Vide si l'édition n'a pas de vainqueur.
 */
export function championLineup<P extends Pick<PerformanceFact, 'team' | 'role'>>(
  matches: readonly (FinalGame & { readonly performances: readonly P[] })[],
): P[] {
  const game = lastFinalGame(matches);
  if (game === undefined) return [];
  return game.performances
    .filter((p) => teamKey(p.team) === teamKey(game.winnerTeam))
    .sort((a, b) => compareRoles(a.role, b.role));
}

/** Le score d'une affiche (glossaire) : les manches gagnées par chacune de ses deux équipes. */
export interface MatchupScore {
  readonly teams: Matchup;
  /** Dans l'ordre de `teams`. */
  readonly wins: readonly [number, number];
  /** L'indice, dans `teams`, de l'équipe qui gagne la dernière manche (`editionWinner`). */
  readonly winner: 0 | 1;
}

/**
 * Compte les manches entre deux équipes : 1–0 pour un match simple. Les équipes
 * gardent les côtés de la première manche. Null sans manche, ou si les manches
 * n'opposent pas toutes les deux mêmes équipes : aucun score n'aurait de sens.
 */
export function matchupScore(
  games: readonly (Pick<MatchFact, 'matchNumber' | 'winnerTeam'> & { readonly teams: Matchup })[],
): MatchupScore | null {
  const inOrder = games.toSorted((a, b) => a.matchNumber - b.matchNumber);
  const [first] = inOrder;
  if (first === undefined || matchupConflict(inOrder.map((game) => game.teams)) !== null)
    return null;

  const teamA = teamKey(first.teams[0]);
  const winners = inOrder.map((game): 0 | 1 => (teamKey(game.winnerTeam) === teamA ? 0 : 1));
  const winsOfA = winners.filter((side) => side === 0).length;
  return {
    teams: first.teams,
    wins: [winsOfA, winners.length - winsOfA],
    winner: winners.at(-1) ?? 0,
  };
}
