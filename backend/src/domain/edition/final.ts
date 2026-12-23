import type { MatchFact } from '../facts.ts';
import { teamKey, type MatchEntry } from '../match/entry.ts';

/** L'affiche d'un match : le nom de ses deux équipes. */
export type Matchup = MatchEntry['teams'];

/**
 * Une finale en plusieurs manches oppose toujours les deux mêmes équipes
 * (ADR 0047). Rend la première affiche et la première qui n'oppose pas les
 * mêmes équipes, ou null si tout concorde. Ni les côtés, ni la casse, ni les
 * espaces autour du nom ne comptent.
 */
export function finalConflict(
  finalMatchups: readonly Matchup[],
): readonly [Matchup, Matchup] | null {
  const [first, ...others] = finalMatchups;
  if (first === undefined) return null;
  const other = others.find((matchup) => keyOf(matchup) !== keyOf(first));
  return other === undefined ? null : [first, other];
}

const keyOf = (matchup: Matchup): string => JSON.stringify(matchup.map(teamKey).sort());

/**
 * Le vainqueur d'une édition (glossaire) : l'équipe qui gagne sa finale. Une
 * finale en plusieurs manches se gagne à la dernière.
 */
export function editionWinner(
  matches: readonly Pick<MatchFact, 'matchNumber' | 'winnerTeam' | 'isFinal'>[],
): string | null {
  const lastGame = matches
    .filter((m) => m.isFinal === true)
    .toSorted((a, b) => a.matchNumber - b.matchNumber)
    .at(-1);
  return lastGame?.winnerTeam ?? null;
}
