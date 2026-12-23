import type { MatchEntry } from '../match/entry.ts';

/** L'affiche d'un match : le nom de ses deux équipes. */
export type Matchup = MatchEntry['teams'];

/**
 * Une finale en plusieurs manches oppose toujours les deux mêmes équipes
 * (ADR 0047). Rend la première affiche et la première qui n'oppose pas les
 * mêmes équipes, ou null si tout concorde. Ni les côtés, ni la casse, ni les
 * espaces autour du nom ne comptent.
 */
export function finalConflict(finals: readonly Matchup[]): readonly [Matchup, Matchup] | null {
  const [first, ...others] = finals;
  if (first === undefined) return null;
  const other = others.find((matchup) => keyOf(matchup) !== keyOf(first));
  return other === undefined ? null : [first, other];
}

const keyOf = (matchup: Matchup): string =>
  JSON.stringify(matchup.map((team) => team.trim().toLowerCase()).sort());
