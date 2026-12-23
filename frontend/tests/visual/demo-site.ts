import type { Tier } from '@arrakis/backend/domain';
import type { AdminSource } from '#src/data/admin-source.ts';
import type { AuthSource } from '#src/data/auth-source.ts';
import type { AdminEdition } from '#src/features/admin/admin.ts';
import { toMatches, type MatchPlayerRow, type StandingRow } from '#src/features/edition/edition.ts';
import { aMatch, anEntry, aProfile, NOBODY, REFUSED, type SiteData } from '#support/site-data.ts';

// Une communauté inventée : aucun pseudo, aucune équipe, aucun résultat réel.

const ROLES = ['TOP', 'JGL', 'MID', 'ADC', 'SUP'] as const;
const CHAMPIONS = ['Ornn', 'Gnar', 'Garen', 'Ashe', 'Thresh'] as const;
const PHARES = ['Lanterne', 'Hauban', 'Misaine', 'Boussole', 'Vigie'] as const;
const MAREES = ['Amarre', 'Cabestan', 'Écume', 'Capitaine-au-long-cours', 'Récif'] as const;

/** Les dix joueurs, équipe par équipe, dans l'ordre des rôles. */
const PLAYERS = ([['PHA', PHARES] as const, ['MAR', MAREES] as const] as const).flatMap(
  ([team, names]) =>
    names.map((nickname, line) => ({
      playerId: nickname === 'Lanterne' ? 'p-lanterne' : `p-${team}-${String(line)}`,
      nickname,
      team,
      line,
      role: ROLES[line] ?? 'TOP',
      champion: CHAMPIONS[line] ?? 'Ornn',
    })),
);

const RATINGS: readonly (readonly [number, Tier])[] = [
  [91, 'gold'],
  [86, 'gold'],
  [82, 'gold'],
  [78, 'silver'],
  [75, 'silver'],
  [73, 'silver'],
  [69, 'bronze'],
  [66, 'bronze'],
  [62, 'bronze'],
  [58, 'bronze'],
];

const entries = PLAYERS.map(({ playerId, nickname, team, role }, i) => {
  const [rating, tier] = RATINGS[i] ?? [60, 'bronze'];
  return anEntry({
    playerId,
    nickname,
    role,
    teamTag: team,
    rating,
    tier,
    previousRating: rating + (i % 3) - 1,
    winrate: 80 - i * 5,
  });
});

const matchRows = [1, 2, 3].flatMap((matchNumber) =>
  PLAYERS.map(({ playerId, nickname, team, line, role, champion }): MatchPlayerRow => {
    const winner = matchNumber === 2 ? 'MAR' : 'PHA';
    return {
      matchId: `m-${String(matchNumber)}`,
      matchNumber,
      matchday: null,
      isFinal: matchNumber === 3,
      durationSeconds: 1700 + matchNumber * 120,
      winnerTeam: winner,
      mvp: winner === 'PHA' ? 'Lanterne' : 'Amarre',
      line,
      side: team === 'PHA' ? 'A' : 'B',
      playerId,
      nickname,
      team,
      role,
      champion,
      result: team === winner ? 'win' : 'loss',
      kills: 2 + line,
      deaths: 3,
      assists: 6 + line,
    };
  }),
);

const standings = PLAYERS.map(({ playerId, nickname, team, role, champion }, i): StandingRow => ({
  playerId,
  nickname,
  rank: i + 1,
  team,
  role,
  champion,
  wins: team === 'PHA' ? 2 : 1,
  losses: team === 'PHA' ? 1 : 2,
  kills: 15 - i,
  deaths: 9,
  assists: 24 - i,
  isEventMvp: i === 0,
  resultPoints: team === 'PHA' ? 20 : 10,
  statPoints: 12 - i,
  mvpPoints: i === 0 ? 5 : 0,
  points: (team === 'PHA' ? 20 : 10) + 12 - i + (i === 0 ? 5 : 0),
}));

export const DEMO_SITE: SiteData = {
  leaderboard: { seasonName: 'Saison 3', entries },
  players: {
    'p-lanterne': {
      profile: aProfile(),
      matches: [1, 2, 3].map((matchNumber) =>
        aMatch({
          matchId: `m-${String(matchNumber)}`,
          matchNumber,
          result: matchNumber === 2 ? 'loss' : 'win',
        }),
      ),
    },
  },
  editions: {
    'e-1': {
      edition: {
        editionId: 'e-1',
        name: 'ArrakIn House #5',
        type: 'inhouse',
        date: '2026-11-21',
        seasonName: 'Saison 3',
        location: 'En ligne',
        description: 'Une soirée inventée, pour les captures.',
        eventMvp: 'Lanterne',
        closedAt: '2026-11-21T22:30:00.000Z',
        hasPublishedResults: true,
        hasPublishedFinal: true,
      },
      standings,
      matches: toMatches(matchRows),
      participants: PLAYERS.map(({ playerId, nickname }) => ({ playerId, nickname })),
    },
  },
  recaps: {
    'r-1': {
      publicationId: 'r-1',
      publishedAt: '2026-11-21T22:30:00.000Z',
      editionId: 'e-1',
      editionName: 'ArrakIn House #5',
      winnerTeam: 'PHA',
      eventMvp: { playerId: 'p-lanterne', nickname: 'Lanterne' },
      risers: [
        {
          playerId: 'p-PHA-1',
          nickname: 'Hauban',
          ratingBefore: 72,
          ratingAfter: 86,
          tier: 'gold',
          tierUp: true,
        },
        {
          playerId: 'p-PHA-2',
          nickname: 'Misaine',
          ratingBefore: 80,
          ratingAfter: 82,
          tier: 'gold',
          tierUp: false,
        },
      ],
      tierChangeCount: 3,
      newcomerCount: 1,
      emptied: false,
    },
  },
};

const LEAGUE: AdminEdition = {
  editionId: 'e-2',
  name: 'Ligue D1 #4',
  type: 'league_div1',
  date: '2026-12-14',
  season: { id: 's-3', name: 'Saison 3', status: 'open' },
  closedAt: null,
  hasPublishedResults: true,
  hasPublishedFinal: false,
  draftCount: 2,
  capacity: null,
  registrationCount: 0,
};

export const DEMO_AUTH: AuthSource = {
  ...NOBODY,
  currentUser: () => Promise.resolve({ name: 'Gardien', role: 'admin', adminExpired: false }),
};

/** Ce que la page d'accueil de l'admin lit ; toute commande reste refusée. */
export const DEMO_ADMIN: AdminSource = {
  ...REFUSED,
  editions: () =>
    Promise.resolve([
      LEAGUE,
      {
        ...LEAGUE,
        editionId: 'e-3',
        name: 'Tournoi de printemps',
        type: 'tournament',
        date: '2027-03-20',
        hasPublishedResults: false,
        draftCount: 0,
        capacity: 20,
        registrationCount: 11,
      },
    ]),
  activeSeason: () => Promise.resolve({ id: 's-3', name: 'Saison 3' }),
  ratingRules: () => Promise.resolve('v1'),
  editionForm: () =>
    Promise.resolve({
      edition: null,
      seasons: [{ id: 's-3', name: 'Saison 3', status: 'open' }],
      players: PLAYERS.map(({ playerId, nickname }) => ({ id: playerId, nickname })),
    }),
  lastEditionChange: () =>
    Promise.resolve({ byMe: false, adminName: 'Boussole', changedAt: '2026-12-15T19:40:00.000Z' }),
};
