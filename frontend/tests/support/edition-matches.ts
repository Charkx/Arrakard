import { ROLES } from '@arrakis/backend/domain';
import type { EditionMatch } from '#src/features/admin/edition-matches.ts';

/** Un match publié, Noxus contre Ionia, gagné par Ionia : Joueur 0…4 côté A, 5…9 côté B. */
export function anEditionMatch(overrides: Partial<EditionMatch> = {}): EditionMatch {
  return {
    matchId: 'm-1',
    matchNumber: 1,
    draft: false,
    isFinal: false,
    durationSeconds: 1930,
    winnerTeam: 'Ionia',
    performances: ROLES.flatMap((role, line) =>
      (['A', 'B'] as const).map((side) => ({
        line,
        side,
        playerId: `p-${String(line + (side === 'A' ? 0 : 5))}`,
        team: side === 'A' ? 'Noxus' : 'Ionia',
        role,
        champion: 'Ornn',
        result: side === 'A' ? ('loss' as const) : ('win' as const),
        kills: line,
        deaths: 2,
        assists: 5,
        gold: 9500,
      })),
    ),
    ...overrides,
  };
}
