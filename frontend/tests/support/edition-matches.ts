import { ROLES } from '@arrakis/backend/domain';
import { vi } from 'vitest';
import type { AdminSource } from '#src/data/admin-source.ts';
import type { AuthSource } from '#src/data/auth-source.ts';
import { blankEdition, type EditionForm } from '#src/features/admin/edition-form.ts';
import type { EditionMatch } from '#src/features/admin/edition-matches.ts';
import { NOBODY, REFUSED } from './render.tsx';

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

/** Un admin connecté. */
export const adminAuth: AuthSource = {
  ...NOBODY,
  currentUser: () =>
    Promise.resolve({ accountId: 'u-1', name: 'Kinox', role: 'admin', adminExpired: false }),
};

const BLANK: EditionForm = {
  edition: null,
  knowsStartTime: true,
  knowsSeries: true,
  seasons: [
    { id: 's-3', name: 'Saison 3', status: 'open' },
    { id: 's-2', name: 'Saison 2', status: 'closed' },
  ],
  players: Array.from({ length: 10 }, (_, i) => ({
    id: `p-${String(i)}`,
    nickname: `Joueur ${String(i)}`,
  })),
};

/** La ligue « Ligue D2 #1 », à la version 3, dans cette saison, avec ce MVP de soirée. */
export const league = (seasonId = 's-3', eventMvpPlayerId: string | null = null): EditionForm => ({
  ...BLANK,
  edition: {
    ...blankEdition('2026-11-27', BLANK),
    name: 'Ligue D2 #1',
    type: 'league_div2',
    seasonId,
    version: 3,
    closedAt: null,
    eventMvpPlayerId,
  },
});

const FINAL = anEditionMatch({ matchId: 'm-2', matchNumber: 2, isFinal: true });
const DRAFT = anEditionMatch({ matchId: 'm-3', matchNumber: 3, draft: true });

/** Une source admin en mémoire : ces matchs, dans cette édition. */
export function servingMatches(
  matches: readonly EditionMatch[] = [anEditionMatch(), FINAL, DRAFT],
  form: EditionForm = league(),
) {
  return {
    ...REFUSED,
    editionForm: vi.fn(() => Promise.resolve(form)),
    editionMatches: vi.fn(() => Promise.resolve([...matches])),
    registrations: () => Promise.resolve([]),
    scheduledMatches: () => Promise.resolve(null),
    correctMatch: vi.fn<AdminSource['correctMatch']>(() =>
      Promise.resolve({ eventMvpRemoved: false }),
    ),
    correctSeries: vi.fn<AdminSource['correctSeries']>(() => Promise.resolve()),
    importDirectory: () => Promise.resolve({ players: [], teams: [] }),
    deleteMatch: vi.fn<AdminSource['deleteMatch']>(() =>
      Promise.resolve({ eventMvpRemoved: false }),
    ),
    changeEventMvp: vi.fn<AdminSource['changeEventMvp']>(() => Promise.resolve()),
  } satisfies AdminSource;
}
