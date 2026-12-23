import { explainRating } from '@arrakis/backend/domain';
import { render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { App } from '#src/App.tsx';
import { DataProvider } from '#src/data/DataContext.tsx';
import type { AdminSource } from '#src/data/admin-source.ts';
import type { AuthSource } from '#src/data/auth-source.ts';
import type { DataSource } from '#src/data/data-source.ts';
import type { LeaderboardData, LeaderboardEntry } from '#src/features/leaderboard/leaderboard.ts';
import type { EditionPageData } from '#src/features/edition/edition.ts';
import type { RecapPageData } from '#src/features/recap/recap.ts';
import type { PlayedMatch, PlayerPageData, PlayerProfile } from '#src/features/player/player.ts';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';

/** Un joueur du classement : chaque test ne précise que ce qui compte pour lui. */
export function anEntry(overrides: Partial<LeaderboardEntry> = {}): LeaderboardEntry {
  return {
    playerId: 'p-lanterne',
    nickname: 'Lanterne',
    archived: false,
    role: 'MID',
    teamTag: 'PHA',
    divisions: ['div1'],
    rating: 75,
    impact: 75,
    consistency: 75,
    clutch: 75,
    tier: 'silver',
    games: 10,
    winrate: 50,
    kda: 3,
    recentForm: 'stable',
    editionsPlayed: 2,
    ...overrides,
  };
}

/** Un profil de joueur, avec une note de saison par défaut. */
export function aProfile(overrides: Partial<PlayerProfile> = {}): PlayerProfile {
  return {
    playerId: 'p-lanterne',
    nickname: 'Lanterne',
    teamTag: 'PHA',
    teamName: 'Les Phares',
    seasonName: 'Saison 3',
    // L'exemple A de la spécification de la note : 5 parties, 4 victoires, 19 / 8 / 44.
    season: {
      role: 'JGL',
      rating: 80,
      impact: 93,
      consistency: 68,
      clutch: 80,
      tier: 'gold',
      games: 5,
      wins: 4,
      losses: 1,
      winrate: 80,
      kda: 7.88,
      recentForm: 'up',
      previousRating: 77,
      editionsPlayed: 2,
      topChampions: ['Ornn', 'Gnar', 'Garen'],
      breakdown: explainRating([
        ...Array.from({ length: 4 }, (_, i) => ({
          role: 'JGL' as const,
          result: 'win' as const,
          kills: i === 0 ? 19 : 0,
          deaths: i === 0 ? 8 : 0,
          assists: i === 0 ? 44 : 0,
          weight: 1,
        })),
        { role: 'JGL', result: 'loss', kills: 0, deaths: 0, assists: 0, weight: 1 },
      ]),
    },
    ...overrides,
  };
}

/** Un match d'un joueur. */
export function aMatch(overrides: Partial<PlayedMatch> = {}): PlayedMatch {
  return {
    matchId: 'm-1',
    editionId: 'e-1',
    editionName: 'Ligue D1 #2',
    editionDate: '2026-02-09',
    matchNumber: 1,
    matchday: null,
    role: 'TOP',
    champion: 'Ornn',
    result: 'win',
    kills: 3,
    deaths: 1,
    assists: 7,
    ...overrides,
  };
}

export interface SiteData {
  readonly leaderboard?: LeaderboardData | 'fails';
  /** Les joueurs, par identifiant. Un identifiant absent mène à « joueur introuvable ». */
  readonly players?: Readonly<Record<string, PlayerPageData>> | 'fails';
  /** Les joueurs fusionnés : ancien identifiant → joueur conservé. */
  readonly merged?: Readonly<Record<string, string>>;
  /** Les éditions, par identifiant. */
  readonly editions?: Readonly<Record<string, EditionPageData>> | 'fails';
  /** Les récaps, par identifiant de publication. */
  readonly recaps?: Readonly<Record<string, RecapPageData>> | 'fails';
  /** La connexion ; par défaut, personne n'est connecté. */
  readonly auth?: AuthSource;
  /** Les lectures d'admin ; par défaut, refusées. */
  readonly admin?: AdminSource;
}

const NOBODY: AuthSource = {
  currentUser: () => Promise.resolve(null),
  signIn: () => Promise.resolve(),
  signOut: () => Promise.resolve(),
};

const refused = () => Promise.reject(new Error('Réservé aux admins.'));
export const REFUSED: AdminSource = {
  editions: refused,
  draftMatches: refused,
  editionMatches: refused,
  correctMatch: refused,
  deleteMatch: refused,
  changeEventMvp: refused,
  lastEditionChange: refused,
  ratingRules: refused,
  activeSeason: refused,
  openSeason: refused,
  closeSeason: refused,
  rosters: refused,
  createTeam: refused,
  transferPlayer: refused,
  archiveTeam: refused,
  profiles: refused,
  mergePlayers: refused,
  linkDiscordAccount: refused,
  editionForm: refused,
  createEdition: refused,
  updateEdition: refused,
  archiveEdition: refused,
  closeEdition: refused,
  recordMatch: refused,
  importDirectory: refused,
  importedIn: refused,
  importEdition: refused,
  publicationPreview: refused,
  publishEdition: refused,
};

/** Une source qui sert des données en mémoire, ou qui échoue. */
export function inMemorySource({
  leaderboard = { seasonName: 'Saison 3', entries: [] },
  players = {},
  merged = {},
  editions = {},
  recaps = {},
}: SiteData): DataSource {
  const fails = () => Promise.reject(new Error('Base injoignable'));
  return {
    loadLeaderboard: () => (leaderboard === 'fails' ? fails() : Promise.resolve(leaderboard)),
    loadPlayer: (id) => {
      if (players === 'fails') return fails();
      const into = merged[id];
      return Promise.resolve(into === undefined ? (players[id] ?? null) : { mergedInto: into });
    },
    loadEdition: (id) => (editions === 'fails' ? fails() : Promise.resolve(editions[id] ?? null)),
    loadRecap: (id) => (recaps === 'fails' ? fails() : Promise.resolve(recaps[id] ?? null)),
  };
}

/** Affiche l'adresse courante, pour vérifier où le site mène. */
function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{pathname + search}</output>;
}

/** Ouvre le site à une adresse, avec ses données. */
export function openSite(address: string, data: LeaderboardData | 'fails' | SiteData = {}) {
  const site: SiteData = data === 'fails' || 'entries' in data ? { leaderboard: data } : data;
  return render(
    <MemoryRouter initialEntries={[address]}>
      <I18nProvider>
        <DataProvider
          source={inMemorySource(site)}
          auth={site.auth ?? NOBODY}
          admin={site.admin ?? REFUSED}
        >
          <App />
          <Address />
        </DataProvider>
      </I18nProvider>
    </MemoryRouter>,
  );
}
