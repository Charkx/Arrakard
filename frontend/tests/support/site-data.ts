import type { TeamWithColor } from '#src/shared/identity/team-colors.ts';
import {
  explainRating,
  OFFICIAL_SCORING,
  type RolePeer,
  type SheetStarter,
  type TeamFact,
  tierOf,
} from '@arrakis/backend/domain';
import type { AdminSource } from '#src/data/admin-source.ts';
import type { AuthSource } from '#src/data/auth-source.ts';
import type {
  CommentatorSheetData,
  SheetPageTeam,
} from '#src/features/commentator-sheet/commentator-sheet.ts';
import type { DataSource } from '#src/data/data-source.ts';
import type { LeaderboardData, LeaderboardEntry } from '#src/features/leaderboard/leaderboard.ts';
import type { GalleryData, GalleryPlayer, GallerySeason } from '#src/features/gallery/gallery.ts';
import type { EditionHeader, EditionPageData, SeasonCard } from '#src/features/edition/edition.ts';
import type { CardDetails, SeasonCardDetails } from '#src/shared/components/PlayerCard.tsx';
import type { RegisteredPlayer } from '#src/shared/registration/registration.ts';
import type { HomeData, HomeRecap } from '#src/features/home/home.ts';
import type { ListedEdition } from '#src/features/editions/editions.ts';
import type {
  QuickSearchData,
  SearchableEdition,
  SearchablePlayer,
  SearchableTeam,
} from '#src/features/search/search.ts';
import type {
  PlayerSeasonReview,
  SeasonPageData,
  SeasonSummary,
} from '#src/features/season/season.ts';
import type { TeamMatch, TeamPageData } from '#src/features/team/team.ts';
import type { PublishedPatchNote } from '#src/features/patch-notes/patch-notes.ts';
import type { PlayerShift } from '#src/shared/rating-shifts/rating-shifts.ts';
import type { ScheduledMatch } from '#src/shared/scheduled-matches.ts';
import type { RecapData } from '#src/shared/recap/recap.ts';
import type { HistoryGame, HistorySeries, OpenedGame } from '#src/features/player/history.ts';
import type {
  BadgeWinView,
  TimelineStepView,
  PlayedMatch,
  PlayerPageData,
  PlayerProfile,
} from '#src/features/player/player.ts';

// Sans outil de test : ce fichier sert aussi dans un vrai navigateur (`tests/visual/`).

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

/** Un joueur de la galerie. Sans identifiant précisé, son pseudo en tient lieu. */
export function aGalleryPlayer(overrides: Partial<GalleryPlayer> = {}): GalleryPlayer {
  return { ...anEntry(), playerId: overrides.nickname ?? 'p-lanterne', aliases: [], ...overrides };
}

/** Une saison de la galerie : la Saison 3, en cours. */
export const aGallerySeason = (overrides: Partial<GallerySeason> = {}): GallerySeason => ({
  seasonId: 's-3',
  name: 'Saison 3',
  closed: false,
  players: [],
  ...overrides,
});

/** Un joueur de la recherche rapide. Sans identifiant précisé, son pseudo en tient lieu. */
export const aSearchablePlayer = (overrides: Partial<SearchablePlayer> = {}): SearchablePlayer => ({
  playerId: overrides.nickname ?? 'p-lanterne',
  nickname: 'Lanterne',
  aliases: [],
  role: 'MID',
  seasonName: 'Saison 3',
  rating: 75,
  tier: 'silver',
  ...overrides,
});

/** Une équipe de la recherche rapide, jamais renommée. */
export const aSearchableTeam = (overrides: Partial<SearchableTeam> = {}): SearchableTeam => ({
  teamId: overrides.name ?? 't-1',
  tag: 'PHA',
  name: 'Les Phares',
  color: null,
  formerNames: [],
  ...overrides,
});

/** Une édition de la recherche rapide. */
export const aSearchableEdition = (
  overrides: Partial<SearchableEdition> = {},
): SearchableEdition => ({
  editionId: overrides.name ?? 'e-1',
  name: 'ArrakIn House #5',
  date: '2026-11-21',
  ...overrides,
});

/** Ce que lit la recherche rapide ; vide par défaut. */
export const searchData = (overrides: Partial<QuickSearchData> = {}): QuickSearchData => ({
  players: [],
  teams: [],
  editions: [],
  ...overrides,
});

/** Une édition de la liste. Sans identifiant précisé, son nom en tient lieu. */
export function aListedEdition(overrides: Partial<ListedEdition> = {}): ListedEdition {
  return {
    editionId: overrides.name ?? 'e-1',
    name: 'ArrakIn House #5',
    type: 'inhouse',
    date: '2026-11-21',
    startTime: null,
    subtitle: null,
    location: null,
    bannerPattern: null,
    streamed: false,
    closedAt: null,
    seasonClosed: false,
    hasPublishedResults: false,
    hasPublishedFinal: false,
    finalGames: [],
    arrakisWon: null,
    eventMvp: null,
    lastMatchday: null,
    ...overrides,
  };
}

/** L'en-tête d'une édition : une In House, sans rien de plus. */
export const aHeader = (overrides: Partial<EditionHeader> = {}): EditionHeader => ({
  editionId: 'e-1',
  name: 'ArrakIn House #5',
  type: 'inhouse',
  date: '2026-11-21',
  startTime: null,
  subtitle: null,
  location: null,
  description: null,
  url: null,
  bannerPattern: null,
  streamed: false,
  capacity: null,
  seasonId: 's-3',
  seasonName: 'Saison 3',
  seasonClosed: false,
  arrakisWon: null,
  eventMvp: null,
  closedAt: null,
  hasPublishedResults: false,
  hasPublishedFinal: false,
  scoring: OFFICIAL_SCORING,
  ...overrides,
});

/** La carte d'un joueur dans la saison d'une édition. */
export const aSeasonCard = (overrides: Partial<SeasonCard> = {}): SeasonCard => ({
  playerId: 'p-lanterne',
  role: 'TOP',
  rating: 75,
  tier: 'silver',
  teamTag: 'PHA',
  impact: 75,
  consistency: 75,
  clutch: 75,
  games: 10,
  ...overrides,
});

/** Une In House à venir le 20 décembre 2026, dont les inscriptions sont ouvertes. */
export const anUpcomingInhouse = (overrides: Partial<EditionHeader> = {}): EditionPageData => ({
  edition: aHeader({ name: 'ArrakIn House #6', date: '2026-12-20', ...overrides }),
  standings: [],
  matches: [],
  scheduledMatches: [],
  participants: [],
  eventMvpId: null,
  hiddenPlayerIds: new Set(),
  recaps: [],
  cards: [],
  teamColors: [],
});

/** Un match à venir : les Phares contre les Marées, vendredi 18 décembre 2026 à 21 h. */
export const aScheduledMatch = (overrides: Partial<ScheduledMatch> = {}): ScheduledMatch => ({
  scheduledMatchId: 'sm-1',
  editionId: 'e-1',
  matchday: 3,
  startsAt: '2026-12-18T20:00:00.000Z',
  teams: [
    { id: 't-1', tag: 'PHA', name: 'Les Phares' },
    { id: 't-2', tag: 'MAR', name: 'Marées' },
  ],
  ruling: null,
  ...overrides,
});

/** Une équipe permanente, telle qu'un match la reconnaît. */
export const aPermanentTeam = (overrides: Partial<TeamWithColor> = {}): TeamWithColor => ({
  id: 't-1',
  tag: 'PHA',
  name: 'Les Phares',
  color: null,
  divisions: [],
  archived: false,
  ...overrides,
});

/** Un match d'une équipe : PHA gagne contre MAR, dans une ligue de la saison active. */
export const aTeamMatch = (overrides: Partial<TeamMatch> = {}): TeamMatch => ({
  matchId: 'm-1',
  matchNumber: 1,
  matchday: 1,
  isFinal: false,
  winnerTeam: 'PHA',
  mvp: null,
  editionId: 'e-ligue',
  editionName: 'Ligue des Phares',
  editionDate: '2026-10-03',
  editionType: 'league_div1',
  seasonId: 's-3',
  seasonName: 'Saison 3',
  durationSeconds: 1800,
  teamA: 'PHA',
  teamB: 'MAR',
  won: true,
  lines: [],
  performances: [],
  ...overrides,
});

/** Une équipe sans joueur ni match. */
export const aTeam = (overrides: Partial<TeamPageData> = {}): TeamPageData => ({
  teamId: 't-1',
  tag: 'PHA',
  name: 'Les Phares',
  color: '#3fb8c9',
  divisions: ['div1'],
  archived: false,
  seasonName: 'Saison 3',
  roster: [],
  cardsUnread: false,
  tiers: new Map(),
  hiddenPlayerIds: new Set(),
  matches: [],
  teamColors: [],
  league: null,
  ...overrides,
});

/** Un joueur d'un match d'équipe : TOP des Phares avec Ornn, vainqueur par défaut. */
export const aTeamPerformance = (
  nickname: string,
  overrides: Partial<TeamMatch['performances'][number]> = {},
): TeamMatch['performances'][number] => ({
  playerId: `p-${nickname}`,
  nickname,
  role: 'TOP',
  team: 'PHA',
  champion: 'Ornn',
  result: 'win',
  kills: 3,
  deaths: 1,
  assists: 7,
  ...overrides,
});

/** Un titulaire noté, sans partie détaillée ni titre. */
export const aStarter = (
  nickname: string,
  card: Partial<NonNullable<SheetStarter['card']>> | null = {},
  overrides: Partial<SheetStarter> = {},
): SheetStarter => ({
  playerId: `p-${nickname}`,
  nickname,
  card: card && { role: 'MID', rating: 75, kda: 3, games: 10, ...card },
  performances: [],
  eventMvps: 0,
  ...overrides,
});

/** La fiche des Phares contre les Marées, sans titulaire ni match. */
export const aCommentatorSheet = ({
  teams: [a, b] = [{}, {}],
  ...overrides
}: Partial<Omit<CommentatorSheetData, 'teams'>> & {
  readonly teams?: readonly [Partial<SheetPageTeam>, Partial<SheetPageTeam>];
} = {}): CommentatorSheetData => ({
  edition: { editionId: 'e-1', name: 'Ligue D2 #4' },
  matchday: null,
  teams: [
    { team: aPermanentTeam(), starters: [], matches: [], ...a },
    {
      team: aPermanentTeam({ id: 't-2', tag: 'MAR', name: 'Marées' }),
      starters: [],
      matches: [],
      ...b,
    },
  ],
  cardsUnread: false,
  matchesUnread: false,
  ...overrides,
});

/** Une étape de la frise d'un joueur : sa première note de la saison, par défaut. */
export const aStep = (overrides: Partial<TimelineStepView> = {}): TimelineStepView => ({
  seasonId: 's-3',
  publicationId: 'pub-1',
  publishedAt: '2026-11-20T21:00:00.000Z',
  editionName: 'IH #1',
  ratingBefore: null,
  rating: 72,
  tier: 'silver',
  ...overrides,
});

/** Un badge gagné dans une édition : « Bourreau », une fois, par défaut. */
export const aBadge = (overrides: Partial<BadgeWinView> = {}): BadgeWinView => ({
  kind: 'executioner',
  count: 1,
  editionId: 'e-1',
  editionName: 'IH #1',
  editionType: 'inhouse',
  editionDate: '2026-11-20',
  seasonId: 's-3',
  ...overrides,
});

/** Un profil de joueur, avec une note de saison par défaut. */
export function aProfile(overrides: Partial<PlayerProfile> = {}): PlayerProfile {
  return {
    playerId: 'p-lanterne',
    nickname: 'Lanterne',
    teamTag: 'PHA',
    teamName: 'Les Phares',
    teamId: null,
    teamColor: null,
    seasonId: 's-3',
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

/** Une page de joueur ; ses saisons, si le test n'en dit rien, sont celle de son profil. */
export type PlayerPageDraft = Omit<PlayerPageData, 'seasons' | 'teams' | 'hiddenPlayerIds'> &
  Partial<Pick<PlayerPageData, 'seasons' | 'teams' | 'hiddenPlayerIds'>>;

export const aPlayerPage = (page: PlayerPageDraft): PlayerPageData => {
  const { seasonId, seasonName, season } = page.profile;
  const isRated = seasonId !== null && seasonName !== null && season !== null;
  return {
    seasons: isRated ? [{ seasonId, name: seasonName, rating: season }] : [],
    teams: [],
    hiddenPlayerIds: new Set(),
    ...page,
  };
};

/** Un match d'un joueur. */
export function aMatch(overrides: Partial<PlayedMatch> = {}): PlayedMatch {
  return {
    matchId: 'm-1',
    editionId: 'e-1',
    editionName: 'Ligue D1 #2',
    editionDate: '2026-02-09',
    matchNumber: 1,
    matchday: null,
    seasonId: 's-3',
    editionType: 'league_div1',
    team: 'PHA',
    durationSeconds: 1800,
    role: 'TOP',
    champion: 'Ornn',
    result: 'win',
    kills: 3,
    deaths: 1,
    assists: 7,
    gold: 12_000,
    ...overrides,
  };
}

/** Une partie de l'historique d'un joueur. */
export const aHistoryGame = (overrides: Partial<HistoryGame> = {}): HistoryGame => ({
  matchId: 'm-1',
  editionId: 'e-1',
  editionName: 'ArrakIn House #5',
  editionType: 'inhouse',
  editionDate: '2026-11-21',
  seasonId: 's-3',
  durationSeconds: 1920,
  team: 'Noxus',
  teamA: 'Noxus',
  teamB: 'Zaun',
  champion: 'Sejuani',
  result: 'win',
  kills: 9,
  deaths: 4,
  assists: 8,
  number: 1,
  ...overrides,
});

/** Une ligne de l'historique : un match simple d'In House, gagné contre Zaun, par défaut. */
export function aHistorySeries(overrides: Partial<HistorySeries> = {}): HistorySeries {
  const games = overrides.games ?? [aHistoryGame()];
  const { matchId, editionId, editionName, editionType, editionDate, team, result } =
    games[0] ?? aHistoryGame();
  return {
    id: matchId,
    editionId,
    editionName,
    editionType,
    editionDate,
    team,
    opponent: 'Zaun',
    score: result === 'win' ? [1, 0] : [0, 1],
    result,
    round: null,
    matchday: null,
    bestOf: 1,
    isSingle: true,
    games,
    ...overrides,
  };
}

/** Un récap : une soirée gagnée par Demacia, avec un MVP et un joueur qui monte. */
export const aRecap = (overrides: Partial<RecapData> = {}): RecapData => ({
  publicationId: 'r-1',
  publishedAt: '2026-11-21T22:30:00.000Z',
  editionId: 'e-1',
  editionName: 'ArrakIn House #5',
  winnerTeam: 'Demacia',
  eventMvp: { playerId: 'p-lanterne', nickname: 'Lanterne' },
  risers: [
    {
      playerId: 'p-hauban',
      nickname: 'Hauban',
      ratingBefore: 72,
      ratingAfter: 86,
      tier: 'gold',
      tierUp: true,
    },
  ],
  newcomerCount: 0,
  newcomers: [],
  ...overrides,
});

/** De nouveaux joueurs dans un récap, de la meilleure première note à la plus basse. */
export const newcomersNamed = (...nicknames: readonly string[]): RecapData['newcomers'] =>
  nicknames.map((nickname, i) => ({
    playerId: `p-${nickname.toLowerCase()}`,
    nickname,
    rating: 74 - i,
    tier: tierOf(74 - i),
  }));

/** Le même sur l'accueil, avec le score de la finale et le rôle du MVP. */
export const aHomeRecap = (overrides: Partial<HomeRecap> = {}): HomeRecap => ({
  ...aRecap(),
  final: { winner: 'Demacia', loser: 'Targon', wins: 2, losses: 1 },
  eventMvpRole: 'JGL',
  ...overrides,
});

/** L'avant/après d'un joueur. Sans identifiant précisé, son pseudo en tient lieu. */
export const aShift = (overrides: Partial<PlayerShift> = {}): PlayerShift => ({
  playerId: overrides.nickname ?? 'p-lanterne',
  nickname: 'Lanterne',
  teamTag: 'PHA',
  dominantRole: 'MID',
  ratingBefore: 78,
  ratingAfter: 75,
  tierBefore: 'silver',
  tierAfter: 'silver',
  ...overrides,
});

/** Une note de patch inventée, la première, publiée pendant une saison. */
export const aPatchNote = (overrides: Partial<PublishedPatchNote> = {}): PublishedPatchNote => ({
  patchNoteId: 'n-1',
  formulaNumber: 1,
  publishedAt: '2026-10-01T18:00:00.000Z',
  title: 'Le large compte double',
  reason: 'Les longues traversées pesaient trop peu.',
  changeBefore: 'Une traversée compte une fois',
  changeAfter: 'Une traversée compte deux fois',
  betweenSeasons: false,
  shifts: [aShift()],
  ...overrides,
});

export interface SiteData {
  readonly home?: Partial<HomeData> | 'fails';
  readonly leaderboard?: LeaderboardData | 'fails';
  readonly gallery?: GalleryData | 'fails';
  /** Ce que trouve la recherche rapide ; par défaut, rien. */
  readonly quickSearch?: Partial<QuickSearchData> | 'fails';
  /** La liste des événements. */
  readonly listedEditions?: readonly ListedEdition[] | 'fails';
  /** Les joueurs, par identifiant. Un identifiant absent mène à « joueur introuvable ». */
  readonly players?: Readonly<Record<string, PlayerPageDraft>> | 'fails';
  /** Les joueurs notés de toute saison et leurs totaux ; par défaut, aucun. */
  readonly seasonPeers?: readonly RolePeer[] | 'fails';
  /** L'historique des joueurs, par identifiant ; par défaut, aucune partie. */
  readonly histories?: Readonly<Record<string, readonly HistorySeries[]>> | 'fails';
  /** Les parties ouvertes, par match. */
  readonly historyGames?: Readonly<Record<string, OpenedGame>> | 'fails';
  /** Ce que montre la carte d'un joueur au-delà de sa note, par identifiant ; par défaut, rien. */
  readonly cardDetails?: Readonly<Record<string, CardDetails>> | 'fails';
  /** Les photos, par joueur ; null : la base ne les connaît pas encore. Par défaut, aucune. */
  readonly photos?: Readonly<Record<string, string>> | null | 'fails';
  /** Les logos, par équipe ; null : la base ne les connaît pas encore. Par défaut, aucun. */
  readonly logos?: Readonly<Record<string, string>> | null | 'fails';
  /** Les joueurs fusionnés : ancien identifiant → joueur conservé. */
  readonly merged?: Readonly<Record<string, string>>;
  /** Les éditions, par identifiant. */
  readonly editions?: Readonly<Record<string, EditionPageData>> | 'fails';
  /** Les équipes, par identifiant. */
  readonly teams?: Readonly<Record<string, TeamPageData>> | 'fails';
  /** Les fiches de match, par `édition/équipe A/équipe B`. */
  readonly sheets?: Readonly<Record<string, CommentatorSheetData>> | 'fails';
  /** Les inscrits à toute édition ; par défaut, personne. */
  readonly registrations?: (editionId: string) => Promise<readonly RegisteredPlayer[] | null>;
  /** L'édition de chaque récap, par identifiant de publication. */
  readonly recapEditions?: Readonly<Record<string, string>> | 'fails';
  /** La page rendue pour toute saison ; par défaut, aucune saison. */
  readonly seasonPage?: SeasonPageData | 'fails';
  /** Ce que montrent les cartes d'une saison close, par `saison/joueur`. */
  readonly seasonCardDetails?: Readonly<Record<string, SeasonCardDetails>> | 'fails';
  /** Les bilans de saison, par `saison/joueur`. */
  readonly reviews?: Readonly<Record<string, PlayerSeasonReview>> | 'fails';
  /** Les notes de patch, de la plus récente à la plus ancienne ; par défaut, aucune. */
  readonly patchNotes?: readonly PublishedPatchNote[] | 'fails';
  /** Des lectures à remplacer une par une : une attente, une panne qui passe. */
  readonly source?: Partial<DataSource>;
  /** La connexion ; par défaut, personne n'est connecté. */
  readonly auth?: AuthSource;
  /** Les lectures d'admin ; par défaut, refusées. */
  readonly admin?: AdminSource;
}

const NO_SEASON_PAGE: SeasonPageData = {
  seasons: [],
  season: null,
  players: [],
  teamColors: [],
  events: null,
  rewards: [],
  winners: new Map(),
  previous: null,
};

/** Une saison close, la 2. */
export const SEASON_2: SeasonSummary = {
  seasonId: 's-2',
  name: 'Saison 2',
  closed: true,
  plannedEndDate: null,
  oneRewardEach: true,
};

/** La page de la saison 2, close, sans joueur ni récompense. */
export const aSeasonPage = (overrides: Partial<SeasonPageData> = {}): SeasonPageData => {
  const season = SEASON_2;
  return { ...NO_SEASON_PAGE, seasons: [season], season, ...overrides };
};

export const NOBODY: AuthSource = {
  hasSavedSession: () => false,
  myCard: () => Promise.resolve(null),
  currentUser: () => Promise.resolve(null),
  myRegistration: () => Promise.resolve(null),
  register: () => Promise.resolve(),
  unregister: () => Promise.resolve(),
  myCustomization: () => Promise.reject(new Error('Aucune carte.')),
  customizeCard: () => Promise.resolve(),
  changePhoto: (shown) => Promise.resolve(shown ? 'shown' : 'removed'),
  signIn: () => Promise.resolve(),
  signOut: () => Promise.resolve(),
};

const refused = () => Promise.reject(new Error('Réservé aux admins.'));
export const REFUSED: AdminSource = {
  editions: refused,
  draftMatches: refused,
  editionMatches: refused,
  registrations: refused,
  removeRegistration: refused,
  correctMatch: refused,
  correctSeries: refused,
  deleteMatch: refused,
  changeEventMvp: refused,
  lastEditionChange: refused,
  latestRules: refused,
  activeSeason: refused,
  openSeason: refused,
  closeSeason: refused,
  rosters: refused,
  createTeam: refused,
  transferPlayer: refused,
  changeTeamColor: refused,
  changeTeamLogo: refused,
  changeTeamDivisions: refused,
  archiveTeam: refused,
  renameTeam: refused,
  restoreTeam: refused,
  profiles: refused,
  mergePlayers: refused,
  linkDiscordAccount: refused,
  renamePlayer: refused,
  editionForm: refused,
  createEdition: refused,
  updateEdition: refused,
  archiveEdition: refused,
  closeEdition: refused,
  recordMatch: refused,
  scheduledMatches: refused,
  scheduleMatch: refused,
  correctScheduledMatch: refused,
  ruleScheduledMatch: refused,
  deleteScheduledMatch: refused,
  importDirectory: refused,
  importedIn: refused,
  importEdition: refused,
  publicationPreview: refused,
  publishEdition: refused,
  simulateRules: refused,
  publishPatchNote: refused,
  followedChannels: refused,
  followChannel: refused,
  unfollowChannel: refused,
  reorderFollowedChannels: refused,
};

/** Une source qui sert des données en mémoire, ou qui échoue. */
export function inMemorySource({
  home = {},
  leaderboard = { seasonName: 'Saison 3', entries: [], teamColors: [] },
  gallery = { seasons: [], teamColors: [] },
  quickSearch = {},
  listedEditions = [],
  players = {},
  seasonPeers = [],
  histories = {},
  historyGames = {},
  cardDetails = {},
  photos = {},
  logos = {},
  merged = {},
  editions = {},
  teams = {},
  sheets = {},
  registrations = () => Promise.resolve([]),
  recapEditions = {},
  seasonPage = NO_SEASON_PAGE,
  seasonCardDetails = {},
  reviews = {},
  patchNotes = [],
  source = {},
}: SiteData): DataSource {
  const fails = () => Promise.reject(new Error('Base injoignable'));
  return {
    loadHome: () =>
      home === 'fails'
        ? fails()
        : Promise.resolve({
            editions: [],
            seasonName: 'Saison 3',
            players: [],
            teamColors: [],
            plannedEndDate: null,
            lastRecap: null,
            playedEditions: [],
            mostEventMvps: null,
            league: null,
            scheduledMatches: [],
            seasonUnread: false,
            leagueUnread: false,
            ...home,
          }),
    loadLiveStatus: () => Promise.resolve([]),
    loadLeaderboard: () => (leaderboard === 'fails' ? fails() : Promise.resolve(leaderboard)),
    loadGallery: () => (gallery === 'fails' ? fails() : Promise.resolve(gallery)),
    loadQuickSearch: () =>
      quickSearch === 'fails' ? fails() : Promise.resolve(searchData(quickSearch)),
    loadSeasonPage: () => (seasonPage === 'fails' ? fails() : Promise.resolve(seasonPage)),
    loadSeasonCardDetails: (seasonId, ids) =>
      seasonCardDetails === 'fails'
        ? fails()
        : Promise.resolve(
            new Map(
              ids.map((id) => [id, seasonCardDetails[`${seasonId}/${id}`] ?? { champions: [] }]),
            ),
          ),
    loadSeasonReview: (...ids) =>
      reviews === 'fails' ? fails() : Promise.resolve(reviews[ids.join('/')] ?? null),
    loadEditions: () => (listedEditions === 'fails' ? fails() : Promise.resolve(listedEditions)),
    loadPlayer: (id) => {
      if (players === 'fails') return fails();
      const [into, page] = [merged[id], players[id]];
      if (into !== undefined) return Promise.resolve({ mergedInto: into });
      return Promise.resolve(page === undefined ? null : aPlayerPage(page));
    },
    loadSeasonPeers: () => (seasonPeers === 'fails' ? fails() : Promise.resolve(seasonPeers)),
    loadPlayerHistory: (id) =>
      histories === 'fails' ? fails() : Promise.resolve(histories[id] ?? []),
    loadHistoryGame: ({ matchId }) =>
      historyGames === 'fails' ? fails() : Promise.resolve(historyGames[matchId] ?? null),
    loadCardDetails: (ids) =>
      cardDetails === 'fails'
        ? fails()
        : Promise.resolve(
            new Map(Object.entries(cardDetails).filter(([playerId]) => ids.includes(playerId))),
          ),
    loadPlayerPhotos: () =>
      photos === 'fails' ? fails() : Promise.resolve(photos && new Map(Object.entries(photos))),
    loadTeamLogos: () =>
      logos === 'fails' ? fails() : Promise.resolve(logos && new Map(Object.entries(logos))),
    loadTeam: (id) => (teams === 'fails' ? fails() : Promise.resolve(teams[id] ?? null)),
    loadCommentatorSheet: (...ids) =>
      sheets === 'fails' ? fails() : Promise.resolve(sheets[ids.join('/')] ?? null),
    loadEdition: (id) => (editions === 'fails' ? fails() : Promise.resolve(editions[id] ?? null)),
    loadRegistrations: registrations,
    loadRecapEdition: (id) =>
      recapEditions === 'fails' ? fails() : Promise.resolve(recapEditions[id] ?? null),
    loadPatchNotes: () => (patchNotes === 'fails' ? fails() : Promise.resolve(patchNotes)),
    loadFormulaNumber: () =>
      patchNotes === 'fails' ? fails() : Promise.resolve(patchNotes[0]?.formulaNumber ?? 0),
    ...source,
  };
}

/** Une équipe connue de l'import, jamais renommée. */
export const knownTeam = (tag: string, name = `Équipe ${tag}`): TeamFact => ({
  id: `t-${tag.toLowerCase()}`,
  tag,
  name,
  archived: false,
  formerTags: [],
  formerNames: [],
});
