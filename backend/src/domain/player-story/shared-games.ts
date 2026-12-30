import type { Encounter, LineupLine } from './encounters.ts';

/** Les parties communes de deux joueurs (glossaire). */
export interface SharedGames {
  /** L'un contre l'autre, quel que soit leur rôle ; les victoires suivent l'ordre demandé. */
  readonly against: { readonly games: number; readonly wins: readonly [number, number] };
  /** Dans la même équipe. */
  readonly together: Pick<Encounter, 'games' | 'wins' | 'losses'>;
}

/** Les parties où ces deux joueurs, différents, étaient tous les deux. */
export function sharedGames(
  lines: readonly LineupLine[],
  [first, second]: readonly [string, string],
): SharedGames {
  const sideOfSecond = new Map(
    lines.filter((l) => l.playerId === second).map((l) => [l.matchId, l.side]),
  );
  const shared = lines.filter((l) => l.playerId === first && sideOfSecond.has(l.matchId));
  const together = recordOf(shared.filter((l) => l.side === sideOfSecond.get(l.matchId)));
  const against = recordOf(shared.filter((l) => l.side !== sideOfSecond.get(l.matchId)));
  return { against: { games: against.games, wins: [against.wins, against.losses] }, together };
}

function recordOf(lines: readonly LineupLine[]): SharedGames['together'] {
  const wins = lines.filter(({ result }) => result === 'win').length;
  return { games: lines.length, wins, losses: lines.length - wins };
}
