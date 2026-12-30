import type { MatchResult } from '../performance.ts';

/** Le plus de victoires l'une après l'autre, dans l'ordre donné. */
export function longestWinRun(results: readonly MatchResult[]): number {
  let run = 0;
  return results.reduce((longest, result) => {
    run = result === 'win' ? run + 1 : 0;
    return Math.max(longest, run);
  }, 0);
}
