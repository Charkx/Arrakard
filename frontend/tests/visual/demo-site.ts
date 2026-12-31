import {
  cardChampions,
  explainRating,
  readLogo,
  tierOf,
  type CardBackground,
  type Career,
  type LiveStream,
  type Role,
} from '@arrakis/backend/domain';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import type { AuthSource, MyCard } from '#src/data/auth-source.ts';
import type { AdminEdition } from '#src/features/admin/admin.ts';
import {
  performancesOf,
  toMatches,
  type MatchPlayerRow,
  type StandingRow,
} from '#src/features/edition/edition.ts';
import { NO_LOOK } from '#src/features/player/customization.ts';
import type {
  BadgeWinView,
  PlayedMatch,
  PlayerProfile,
  PlayerStory,
  SeasonRanking,
} from '#src/features/player/player.ts';
import type { EditionForm } from '#src/features/admin/edition-form.ts';
import { anEditionMatch } from '#support/edition-matches.ts';
import {
  aBadge,
  aHeader,
  aHomeRecap,
  aRecap,
  anUpcomingInhouse,
  aListedEdition,
  aMatch,
  anEntry,
  aPlayerPage,
  aProfile,
  type PlayerPageDraft,
  aCommentatorSheet,
  aSearchableEdition,
  aGalleryPlayer,
  aGallerySeason,
  aSearchablePlayer,
  aSearchableTeam,
  aSeasonCard,
  aStarter,
  aStep,
  aTeam,
  aTeamMatch,
  aTeamPerformance,
  aPatchNote,
  aShift,
  NOBODY,
  REFUSED,
  SEASON_2,
  type SiteData,
} from '#support/site-data.ts';
import type { CardDetails } from '#src/shared/components/PlayerCard.tsx';
import type { SeasonPageData, SeasonSummary } from '#src/features/season/season.ts';
import type { HomeData } from '#src/features/home/home.ts';
import type { ScheduledMatch } from '#src/shared/scheduled-matches.ts';
import type { RegisteredPlayer } from '#src/shared/registration/registration.ts';
import { demoGames, demoHistory, demoMatches, demoStory, ownMatches } from './demo-history.ts';

// Une communauté inventée : aucun pseudo, aucune équipe, aucun résultat réel.

const ROLES = ['TOP', 'JGL', 'MID', 'ADC', 'SUP'] as const;
const CHAMPIONS = ['Ornn', 'Gnar', 'Garen', 'Ashe', 'Thresh'] as const;
const LIGHTHOUSES = ['Hauban', 'Lanterne', 'Misaine', 'Boussole', 'Vigie'] as const;
const TIDES = ['Amarre', 'Cabestan', 'Écume', 'Capitaine-au-long-cours', 'Récif'] as const;

/** Les dix joueurs, équipe par équipe, dans l'ordre des rôles. */
const PLAYERS = ([['PHA', LIGHTHOUSES] as const, ['MAR', TIDES] as const] as const).flatMap(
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

const RATINGS = [91, 80, 86, 78, 75, 73, 69, 66, 62, 62] as const;
/** Ce que la dernière édition a changé ; Misaine et Boussole comme dans le récap. */
const DELTAS = [1, 3, 14, 2, 0, -2, 5, 0, -1, 1] as const;
const FORMS = ['up', 'stable', 'up', 'down', 'stable'] as const;

/** Le profil photographié ; le classement en reprend la note. */
const LANTERNE = aProfile({ teamId: 't-PHA' });

/** L'explication d'une note inventée : les mêmes K/D/A à chaque partie, les victoires d'abord. */
const breakdownOf = (
  role: Role,
  { games, wins }: { readonly games: number; readonly wins: number },
  kda: { readonly kills: number; readonly deaths: number; readonly assists: number },
) =>
  explainRating(
    Array.from({ length: games }, (_, i) => ({
      role,
      result: i < wins ? ('win' as const) : ('loss' as const),
      ...kda,
      weight: 1,
    })),
  );

/** Trois parties : pas encore de place au classement, et un calcul sous le plancher. */
const APPRENTI_BREAKDOWN = breakdownOf(
  'SUP',
  { games: 3, wins: 1 },
  { kills: 1, deaths: 4, assists: 9 },
);
const FANAL_BREAKDOWN = breakdownOf(
  'JGL',
  { games: 20, wins: 17 },
  { kills: 7, deaths: 3, assists: 8 },
);
const MOUSSE_BREAKDOWN = breakdownOf(
  'JGL',
  { games: 8, wins: 5 },
  { kills: 4, deaths: 3, assists: 7 },
);

/** Une carte Élite : le titre et le fond lui sont ouverts (ADR 0055). */
const FANAL = aProfile({
  playerId: 'p-fanal',
  nickname: 'Fanal',
  season: LANTERNE.season && {
    ...LANTERNE.season,
    ...FANAL_BREAKDOWN.result,
    previousRating: 91,
    breakdown: FANAL_BREAKDOWN,
  },
});

/** Une carte Bronze : ni titre, ni fond (ADR 0055). */
const MOUSSE = aProfile({
  playerId: 'p-mousse',
  nickname: 'Mousse',
  season: LANTERNE.season && {
    ...LANTERNE.season,
    ...MOUSSE_BREAKDOWN.result,
    previousRating: 65,
    breakdown: MOUSSE_BREAKDOWN,
  },
});

/** Absent cette saison, mais il a gagné des badges avant. */
const VIGIE = aProfile({
  playerId: 'p-vigie',
  nickname: 'Vigie',
  seasonId: null,
  seasonName: null,
  season: null,
});
/** Seulement des parties hors saison : ni note, ni carte. */
const CORSAIRE = aProfile({
  playerId: 'p-corsaire',
  nickname: 'Corsaire',
  teamTag: null,
  teamName: null,
  season: null,
});
const GOEMON = aProfile({ playerId: 'p-goemon', nickname: 'Goémon', season: null });

/** Une saison passée inventée : sa note est celle que donne son calcul. */
const aPastSeason = (
  seasonId: string,
  name: string,
  record: { readonly games: number; readonly wins: number },
  topChampions: readonly string[],
) => {
  const [kda, base] = [{ kills: 4, deaths: 3, assists: 8 }, LANTERNE.season];
  if (base === null) throw new Error('Lanterne a une note cette saison.');
  const breakdown = breakdownOf('JGL', record, kda);
  const { games, wins } = record;
  const rating = {
    ...base,
    ...breakdown.result,
    tier: tierOf(breakdown.result.rating),
    games,
    wins,
    losses: games - wins,
    winrate: Math.round((wins / games) * 100),
    kda: 4,
    topChampions,
    breakdown,
  };
  return { seasonId, name, rating };
};
const LANTERNE_IN_SEASON_2 = aPastSeason('s-2', 'Saison 2', { games: 34, wins: 21 }, [
  'Garen',
  'Vi',
]);
const LANTERNE_IN_SEASON_1 = aPastSeason('s-1', 'Saison 1', { games: 11, wins: 8 }, ['Garen']);

/** Le parcours d'un joueur qui a débloqué une partie des titres. */
const aDemoCareer = ({ season }: PlayerProfile): Career => ({
  games: 24,
  wins: 15,
  kills: 122,
  deaths: 70,
  assists: 130,
  roles: ['JGL', 'MID'],
  teams: ['PHA', 'Demacia'],
  eventMvps: 1,
  seasonRating: season,
});

/** Le pire cas de mise en page : un pseudo très long, sans équipe. */
const APPRENTI = aProfile({
  playerId: 'p-apprenti',
  nickname: 'Apprentitimonierdugrandlarge',
  teamTag: null,
  teamName: null,
  season: LANTERNE.season && {
    ...LANTERNE.season,
    ...APPRENTI_BREAKDOWN.result,
    role: 'SUP',
    games: 3,
    wins: 1,
    losses: 2,
    winrate: 33,
    kda: 2.5,
    previousRating: null,
    editionsPlayed: 1,
    topChampions: ['Thresh'],
    breakdown: APPRENTI_BREAKDOWN,
  },
});

/** Les parties de sa saison (4 victoires sur 5, 19 / 8 / 44), puis celles qui n'y comptent pas. */
const LANTERNE_MATCHES = [
  ...(
    [
      [1, 'Ornn', 'win', 6, 1, 11],
      [2, 'Gnar', 'loss', 1, 4, 5],
      [3, 'Ornn', 'win', 5, 1, 10],
    ] as const
  ).map(([matchNumber, champion, result, kills, deaths, assists]) =>
    aMatch({
      matchId: `ih-${String(matchNumber)}`,
      matchNumber,
      editionName: 'ArrakIn House #5',
      editionDate: '2026-11-21',
      role: 'JGL',
      champion,
      result,
      kills,
      deaths,
      assists,
    }),
  ),
  ...(
    [
      [1, 'Garen', 4, 1, 9],
      [2, 'Gnar', 3, 1, 9],
    ] as const
  ).map(([matchNumber, champion, kills, deaths, assists]) =>
    aMatch({
      matchId: `ligue-${String(matchNumber)}`,
      editionId: 'e-2',
      matchNumber,
      matchday: 1,
      editionName: 'Ligue des Marées',
      editionDate: '2026-12-04',
      role: 'JGL',
      champion,
      kills,
      deaths,
      assists,
    }),
  ),
  aMatch({
    matchId: 'amical',
    editionId: 'e-amical',
    editionName: 'Soirée amicale du grand large',
    editionDate: '2026-08-14',
    seasonId: null,
    editionType: 'inhouse',
    team: 'Demacia',
    role: 'JGL',
    champion: 'Aurelion Sol',
    kills: 12,
    deaths: 10,
    assists: 14,
  }),
  aMatch({
    matchId: 'ancien',
    editionId: 'e-ancien',
    editionName: 'Ligue des Phares',
    editionDate: '2025-10-03',
    seasonId: 's-2',
    matchday: 2,
    matchNumber: 11,
    role: 'TOP',
    champion: 'Garen',
    result: 'loss',
  }),
];

const APPRENTI_MATCHES = (['win', 'loss', 'loss'] as const).map((result, i) =>
  aMatch({
    matchId: `apprenti-${String(i)}`,
    matchNumber: i + 1,
    editionName: 'ArrakIn House #5',
    editionDate: '2026-11-21',
    editionType: 'inhouse',
    team: 'Noxus',
    role: 'SUP',
    champion: 'Thresh',
    result,
    kills: 1,
    deaths: 4,
    assists: 9,
  }),
);

const SHOWN_SEASON: SeasonSummary = {
  seasonId: 's-3',
  name: 'Saison 3',
  closed: false,
  plannedEndDate: '2027-01-04',
  oneRewardEach: true,
};

const entries = PLAYERS.map(({ playerId, nickname, team, role }, i) => {
  const rating = RATINGS[i] ?? 60;
  const { season } = LANTERNE;
  return anEntry({
    playerId,
    nickname,
    role,
    teamTag: team,
    rating,
    tier: tierOf(rating),
    previousRating: rating - (DELTAS[i] ?? 0),
    winrate: 80 - i * 5,
    kda: 5.03 - i * 0.31,
    games: 26 - i,
    recentForm: FORMS[i % FORMS.length] ?? 'stable',
    ...(playerId === LANTERNE.playerId &&
      season && {
        rating: season.rating,
        tier: season.tier,
        impact: season.impact,
        consistency: season.consistency,
        clutch: season.clutch,
        previousRating: season.previousRating ?? season.rating,
        games: season.games,
        winrate: season.winrate,
        kda: season.kda,
        recentForm: season.recentForm,
      }),
  });
});

/** Les équipes des matchs : celles d'une soirée In House, puis celles d'une ligue. */
const ROSTERS: Readonly<Record<string, readonly string[]>> = {
  Demacia: LIGHTHOUSES,
  Targon: TIDES,
  Zaun: ['Balise', 'Grappin', 'Embrun', 'Drisse', 'Noroît'],
  Piltover: ['Étrave', 'Sextant', 'Goémon', 'Quille', 'Ressac'],
  PHA: LIGHTHOUSES,
  MAR: TIDES,
  'Les Gardiens du Grand Large': ['Balise', 'Grappin', 'Embrun', 'Drisse', 'Noroît'],
  GGL: ['Balise', 'Grappin', 'Embrun', 'Drisse', 'Noroît'],
  VNT: ['Étrave', 'Sextant', 'Goémon', 'Quille', 'Ressac'],
};

const playerIdOf = (nickname: string) =>
  PLAYERS.find((player) => player.nickname === nickname)?.playerId ?? `p-${nickname}`;

/** Les nouveaux d'un récap, de la meilleure première note à la plus basse. */
const demoNewcomers = (...newcomers: readonly (readonly [string, number])[]) =>
  newcomers.map(([nickname, rating]) => ({
    playerId: playerIdOf(nickname),
    nickname,
    rating,
    tier: tierOf(rating),
  }));

const aDemoRiser = (nickname: string, ratingBefore: number, ratingAfter: number) => ({
  playerId: playerIdOf(nickname),
  nickname,
  ratingBefore,
  ratingAfter,
  tier: tierOf(ratingAfter),
  tierUp: tierOf(ratingBefore) !== tierOf(ratingAfter),
});

const INHOUSE_RECAP = aRecap({
  eventMvp: { playerId: 'p-PHA-0', nickname: 'Hauban' },
  risers: [aDemoRiser('Misaine', 72, 86), aDemoRiser('Boussole', 76, 78)],
  newcomerCount: 1,
  newcomers: demoNewcomers(['Grappin', 68]),
});

/** Les trois récaps d'une ligue, un par publication, du plus récent au plus ancien. */
const AUTUMN_RECAPS = [
  aRecap({
    publicationId: 'r-automne-3',
    publishedAt: '2026-10-25T22:30:00.000Z',
    risers: ['Écume', 'Misaine', 'Hauban', 'Boussole', 'Lanterne', 'Balise'].map((name, i) =>
      aDemoRiser(name, 79 - i, 88 - i * 2),
    ),
  }),
  aRecap({
    publicationId: 'r-automne-2',
    publishedAt: '2026-10-18T22:30:00.000Z',
    risers: [aDemoRiser('Balise', 70, 73)],
  }),
  aRecap({
    publicationId: 'r-automne-1',
    publishedAt: '2026-10-11T22:30:00.000Z',
    risers: [],
    newcomerCount: 2,
    newcomers: demoNewcomers(['Balise', 70], ['Grappin', 68]),
  }),
];

/** La première soirée d'une saison : personne ne monte, tous les joueurs sont nouveaux. */
const FIRST_NIGHT_RECAP = aHomeRecap({
  publicationId: 'r-premiere',
  editionId: 'e-premiere',
  risers: [],
  newcomerCount: 24,
  newcomers: demoNewcomers(
    ['Hauban', 91],
    ['Apprentitimonierdugrandlarge', 86],
    ['Lanterne', 84],
    ['Capitaine-au-long-cours', 79],
    ['Misaine', 77],
    ...Array.from({ length: 19 }, (_, i) => [`Matelot-${String(i + 1)}`, 76 - i] as const),
  ),
});

/** Un match entre deux équipes ; le MVP est un joueur de l'équipe gagnante. */
function aDemoMatch(
  matchNumber: number,
  [teamA, teamB]: readonly [string, string],
  winnerTeam: string,
  {
    matchday = null,
    isFinal = false,
    series,
  }: Partial<Pick<MatchPlayerRow, 'matchday' | 'isFinal' | 'series'>> = {},
): MatchPlayerRow[] {
  return (
    [
      ['A', teamA],
      ['B', teamB],
    ] as const
  ).flatMap(([side, team]) =>
    (ROSTERS[team] ?? []).map((nickname, line) => ({
      matchId: `m-${String(matchNumber)}`,
      matchNumber,
      matchday,
      isFinal,
      durationSeconds: 1700 + matchNumber * 60,
      winnerTeam,
      mvp: ROSTERS[winnerTeam]?.[matchNumber % 3] ?? null,
      line,
      side,
      playerId: playerIdOf(nickname),
      nickname,
      team,
      role: ROLES[line] ?? 'TOP',
      champion: CHAMPIONS[line] ?? 'Ornn',
      result: team === winnerTeam ? ('win' as const) : ('loss' as const),
      // Chaque match a ses chiffres : les exploits ne sont pas tous à égalité.
      kills: 2 + line + ((matchNumber * (line + 2)) % 5) + (team === winnerTeam ? 1 : 0),
      deaths: 1 + ((matchNumber + line) % 4),
      assists: 6 + line + ((matchNumber * 3 + line) % 7),
      gold: 13_400 - line * 1150,
      ...(series && { series }),
    })),
  );
}

/** Une soirée de poules, puis une finale en trois manches dont les côtés s'inversent. */
const INHOUSE_MATCHES = toMatches([
  ...aDemoMatch(1, ['Piltover', 'Demacia'], 'Demacia'),
  ...aDemoMatch(2, ['Piltover', 'Zaun'], 'Zaun'),
  ...aDemoMatch(3, ['Piltover', 'Targon'], 'Targon'),
  ...aDemoMatch(4, ['Demacia', 'Zaun'], 'Demacia'),
  ...aDemoMatch(5, ['Zaun', 'Targon'], 'Targon'),
  ...aDemoMatch(6, ['Demacia', 'Targon'], 'Demacia', { isFinal: true }),
  ...aDemoMatch(7, ['Targon', 'Demacia'], 'Targon', { isFinal: true }),
  ...aDemoMatch(8, ['Demacia', 'Targon'], 'Demacia', { isFinal: true }),
]);

/** Un tournoi en séries saisies (ADR 0074) : une BO3 en trois manches, puis la finale en BO5. */
const LOSER_ROUND = { id: 'serie-1', round: 'loserRound', matchday: null, bestOf: 3 } as const;
const GRAND_FINAL = { id: 'serie-2', round: 'grandFinal', matchday: null, bestOf: 5 } as const;
const SERIES_MATCHES = toMatches([
  ...aDemoMatch(1, ['PHA', 'MAR'], 'PHA', { series: LOSER_ROUND }),
  ...aDemoMatch(2, ['MAR', 'PHA'], 'MAR', { series: LOSER_ROUND }),
  ...aDemoMatch(3, ['PHA', 'MAR'], 'PHA', { series: LOSER_ROUND }),
  ...[4, 5, 6].flatMap((n) =>
    aDemoMatch(n, ['PHA', 'Les Gardiens du Grand Large'], 'PHA', {
      series: GRAND_FINAL,
      isFinal: true,
    }),
  ),
]);

/** Deux journées d'une ligue, avec un nom d'équipe très long. */
const LEAGUE_MATCHES = toMatches([
  ...aDemoMatch(1, ['PHA', 'MAR'], 'PHA', { matchday: 1 }),
  ...aDemoMatch(2, ['Les Gardiens du Grand Large', 'PHA'], 'PHA', { matchday: 1 }),
  ...aDemoMatch(3, ['MAR', 'Les Gardiens du Grand Large'], 'Les Gardiens du Grand Large', {
    matchday: 2,
  }),
  ...aDemoMatch(4, ['MAR', 'PHA'], 'MAR', { matchday: 2 }),
]);

/** Une ligue terminée : deux journées, puis une finale en un match, avec un remplaçant. */
const FINISHED_LEAGUE_MATCHES = toMatches([
  ...aDemoMatch(1, ['PHA', 'MAR'], 'MAR', { matchday: 1 }),
  ...aDemoMatch(2, ['Les Gardiens du Grand Large', 'PHA'], 'PHA', { matchday: 2 }),
  ...aDemoMatch(3, ['PHA', 'MAR'], 'PHA', { matchday: 3, isFinal: true }).map((row) =>
    row.nickname === 'Vigie' ? { ...row, playerId: 'p-Balise', nickname: 'Balise' } : row,
  ),
]);

/** Une ligue en séries saisies, jusqu'à la grande finale : trois journées, puis quatre tours. */
const AUTUMN_SERIES = [
  [1, null, 3, 'MAR', 'GGL', '010'],
  [1, null, 3, 'PHA', 'VNT', '00'],
  [2, null, 3, 'PHA', 'GGL', '101'],
  [2, null, 3, 'MAR', 'VNT', '00'],
  [3, null, 3, 'PHA', 'MAR', '010'],
  [3, null, 3, 'GGL', 'VNT', '11'],
  [null, 'winnerFinal', 5, 'PHA', 'MAR', '10110'],
  [null, 'loserRound', 3, 'GGL', 'VNT', '11'],
  [null, 'loserFinal', 5, 'PHA', 'VNT', '000'],
  [null, 'grandFinal', 5, 'MAR', 'PHA', '0100'],
] as const;
const AUTUMN_MATCHES = toMatches(
  AUTUMN_SERIES.flatMap(([matchday, round, bestOf, a, b, winners], i) =>
    Array.from(winners, (winner) => ({
      teams: [a, b] as const,
      winner: winner === '0' ? a : b,
      facts: {
        matchday,
        isFinal: round === 'grandFinal',
        series: { id: `automne-${String(i)}`, round, matchday, bestOf },
      },
    })),
  ).flatMap(({ teams, winner, facts }, i) => aDemoMatch(i + 1, teams, winner, facts)),
);

/** Les équipes de la Div 2 : une en couleur, une au nom très long, une qui n'a pas encore joué. */
const LEAGUE_TEAMS = [
  ['MAR', 'Marées', '#e58fb0'],
  ['PHA', 'Les Phares', '#3fb8c9'],
  ['GGL', 'Les Gardiens du Grand Large', null],
  ['VNT', 'Vent du Sud', '#b7c95a'],
].map(([tag, name, color]) => ({
  id: `t-${String(tag)}`,
  tag: tag ?? '',
  name: name ?? '',
  color: color ?? null,
  divisions: ['div2' as const],
  archived: false,
}));

const HOME_LEAGUE = aHeader({
  editionId: 'e-2',
  name: 'Ligue des Marées',
  type: 'league_div2',
  date: '2026-12-04',
  streamed: true,
  hasPublishedResults: true,
});

/** Le match à venir de ces deux équipes de la Div 2. */
function aDemoScheduled(
  matchday: number,
  startsAt: string,
  tags: readonly [string, string],
  ruling: ScheduledMatch['ruling'] = null,
): ScheduledMatch {
  const [a, b] = tags.map((tag) => {
    const team = LEAGUE_TEAMS.find((known) => known.tag === tag);
    return { id: team?.id ?? tag, tag, name: team?.name ?? tag };
  });
  if (a === undefined || b === undefined) throw new Error('Il faut deux équipes.');
  return {
    scheduledMatchId: `sm-${String(matchday)}-${tags.join('-')}`,
    editionId: 'e-2',
    matchday,
    startsAt,
    teams: [a, b],
    ruling,
  };
}

/**
 * Ce qui reste à jouer dans la Ligue des Marées : une fin de journée, puis la suivante. Avant, un
 * match annulé et un forfait (ADR 0064).
 */
const SCHEDULED = [
  aDemoScheduled(1, '2026-12-04T21:15:00.000Z', ['MAR', 'VNT'], { kind: 'cancelled' }),
  aDemoScheduled(2, '2026-12-11T21:15:00.000Z', ['GGL', 'VNT'], {
    kind: 'forfeit',
    teamId: 't-VNT',
  }),
  aDemoScheduled(3, '2026-12-18T20:00:00.000Z', ['PHA', 'VNT']),
  aDemoScheduled(3, '2026-12-18T21:15:00.000Z', ['MAR', 'GGL']),
  aDemoScheduled(4, '2027-01-08T20:00:00.000Z', ['GGL', 'PHA']),
  aDemoScheduled(4, '2027-01-08T21:15:00.000Z', ['PHA', 'MAR']),
];

/** La frise de Lanterne, de saison en saison : des hausses, des baisses, puis sa note d'aujourd'hui. */
const TIMELINE = (
  [
    ['s-1', 'Soirée amicale du grand large', '2026-08-14', 72],
    ['s-1', 'Ligue des Récifs', '2026-09-05', 77],
    ['s-1', 'Ligue des Brumes', '2026-09-12', LANTERNE_IN_SEASON_1.rating.rating],
    ['s-2', 'Ligue des Phares', '2026-10-03', 71],
    ['s-2', 'Ligue d’automne', '2026-10-04', LANTERNE_IN_SEASON_2.rating.rating],
    ['s-3', 'IH des Phares', '2026-11-20', 72],
    ['s-3', 'Ligue des Gardiens du Grand Large', '2026-11-27', 84],
    ['s-3', 'Ligue des Gardiens du Grand Large', '2026-12-04', 77],
    ['s-3', 'Ligue des Gardiens du Grand Large', '2026-12-11', 80],
  ] as const
).map(([seasonId, editionName, date, rating], i, steps) => {
  const before = steps[i - 1];
  return aStep({
    seasonId,
    publicationId: `pub-${String(i + 1)}`,
    publishedAt: `${date}T21:00:00.000Z`,
    editionName,
    ratingBefore: before?.[0] === seasonId ? before[3] : null,
    rating,
    tier: tierOf(rating),
  });
});

const HARBOUR_NIGHT = {
  editionId: 'e-1',
  editionName: 'IH des Phares',
  editionDate: '2026-11-20',
};
const GREAT_LAN = {
  editionId: 'e-lan',
  editionName: 'LAN des Gardiens du Grand Large',
  editionType: 'external_lan' as const,
  editionDate: '2026-10-17',
};

/** Les badges inventés de Lanterne : un par rareté au moins, un gagné souvent, une LAN. */
const BADGES = [
  aBadge({ ...GREAT_LAN, kind: 'champion' }),
  aBadge({ ...HARBOUR_NIGHT, kind: 'flawless', count: 2 }),
  aBadge({ ...HARBOUR_NIGHT, kind: 'unbeaten' }),
  aBadge({ ...HARBOUR_NIGHT, kind: 'executioner' }),
  aBadge({ ...GREAT_LAN, kind: 'lan' }),
  aBadge({ ...HARBOUR_NIGHT, kind: 'attendee' }),
  aBadge({ ...GREAT_LAN, kind: 'attendee' }),
  ...[1, 2, 3, 4].map((month) =>
    aBadge({
      kind: 'attendee',
      editionId: `e-old-${String(month)}`,
      editionName: `IH des Embruns #${String(month)}`,
      editionDate: `2026-0${String(month)}-14`,
      seasonId: 's-2',
    }),
  ),
];

/** Une soirée amicale et une LAN, toutes deux hors saison. */
const OFF_SEASON_BADGES = [
  aBadge({ ...GREAT_LAN, seasonId: null, kind: 'champion' }),
  aBadge({ ...GREAT_LAN, seasonId: null, kind: 'lan' }),
  aBadge({ ...GREAT_LAN, seasonId: null, kind: 'attendee' }),
  aBadge({
    kind: 'attendee',
    editionId: 'e-hors-saison',
    editionName: 'Soirée amicale du grand large',
    editionDate: '2026-08-14',
    seasonId: null,
  }),
];

/** Trois badges aux noms les plus longs, gagnés plusieurs fois : le pire cas sous une carte. */
const LONG_BADGES = [
  aBadge({ ...HARBOUR_NIGHT, kind: 'tripleCrown', count: 12 }),
  aBadge({ ...HARBOUR_NIGHT, kind: 'marathoner', count: 12 }),
  aBadge({ ...HARBOUR_NIGHT, kind: 'matchMvp', count: 12 }),
];
/** Un joueur d'une seule soirée. */
const FIRST_NIGHT_BADGES = [
  aBadge({ ...HARBOUR_NIGHT, kind: 'marathoner' }),
  aBadge({ ...HARBOUR_NIGHT, kind: 'attendee' }),
];

/** Les cartes de la saison ; l'équipe de Zaun n'en a pas. */
const CARDS = [
  ...entries,
  aSeasonCard({ playerId: 'p-Balise', rating: 74, impact: 68, clutch: 81, teamTag: null }),
];

/** Une équipe en couleur ; les autres gardent un écu neutre. */
const TEAM_COLORS = [
  { id: 't-PHA', tag: 'PHA', name: 'Les Phares', color: '#3fb8c9', divisions: [], archived: false },
];

const NO_RESULT = {
  standings: [],
  matches: [],
  scheduledMatches: [],
  participants: [],
  eventMvpId: null,
  hiddenPlayerIds: new Set<string>(),
  recaps: [],
  cards: [],
  teamColors: [],
};

const standings = PLAYERS.map(({ playerId, nickname, team, role, champion }, i): StandingRow => {
  const resultPoints = team === 'PHA' ? 20 : 10;
  const statPoints = 12 - (i === 2 ? 1 : i);
  const mvpPoints = i === 0 ? 5 : 0;
  return {
    playerId,
    nickname,
    // Lanterne et Misaine à égalité, au même rang.
    rank: i === 2 ? 2 : i + 1,
    team: team === 'PHA' ? 'Demacia' : 'Targon',
    role,
    champion,
    wins: team === 'PHA' ? 2 : 1,
    losses: team === 'PHA' ? 1 : 2,
    kills: 15 - (i === 2 ? 1 : i),
    deaths: 9,
    assists: 24 - i,
    isEventMvp: i === 0,
    resultPoints,
    statPoints,
    mvpPoints,
    points: resultPoints + statPoints + mvpPoints,
  };
});

/** Des inscrits : les dix joueurs notés, un sans note, et un sans carte. */
const REGISTERED: readonly RegisteredPlayer[] = [
  ...PLAYERS.map(({ playerId, nickname, team, role }, i): RegisteredPlayer => {
    const rating = RATINGS[i] ?? 60;
    return { playerId, nickname, role, rating, tier: tierOf(rating), teamTag: team };
  }),
  {
    playerId: 'p-embrun',
    nickname: 'Embrun',
    role: 'SUP',
    rating: null,
    tier: null,
    teamTag: null,
  },
  {
    playerId: null,
    nickname: 'moussaillon.du.grand.large',
    role: 'FILL',
    rating: null,
    tier: null,
    teamTag: null,
  },
];

/** Le roster des Phares : cinq titulaires, dont un sans note ; un remplaçant et un coach en plus. */
const TEAM_ROSTER = PLAYERS.slice(0, 5).map(({ playerId, nickname, role }, i) => {
  // Les notes du classement : l'allure des cartes dépend du palier.
  const rating = RATINGS[i] ?? 60;
  return {
    playerId,
    nickname,
    status: 'starter' as const,
    card: i === 3 ? null : { ...aSeasonCard({ playerId, rating, tier: tierOf(rating) }), role },
  };
});

/** Les matchs des Phares sur deux saisons, avec d'anciens joueurs dont une archivée. */
const PHARES_MATCHES = (
  [
    [LEAGUE_MATCHES, 'e-2', 'Ligue des Marées', '2026-12-04', 's-3', 'Saison 3'],
    [AUTUMN_MATCHES, 'e-automne', 'Ligue d’automne', '2026-10-09', 's-3', 'Saison 3'],
    [FINISHED_LEAGUE_MATCHES, 'e-finie', 'Ligue de printemps', '2025-04-10', 's-2', 'Saison 2'],
  ] as const
).flatMap(([matches, editionId, editionName, editionDate, seasonId, seasonName]) =>
  matches
    .filter(({ teamA, teamB }) => [teamA, teamB].includes('PHA'))
    .map((match) => ({
      ...match,
      ...{ editionId, editionName, editionDate, seasonId, seasonName },
      matchId: `${editionId}-${match.matchId}`,
      editionType: 'league_div2' as const,
      won: match.winnerTeam === 'PHA',
      performances: performancesOf(match).map((performance) =>
        // Au printemps, un autre joueur tenait le milieu.
        editionId === 'e-finie' && performance.nickname === 'Misaine'
          ? { ...performance, playerId: 'p-Epave', nickname: 'Épave', champion: 'Orianna' }
          : performance,
      ),
    })),
);

/** Les notes d'avant une note de patch inventée ; null : ce joueur n'en avait pas. */
const RATINGS_BEFORE = [99, 82, 79, 78, 80, 73, null, 68, 72, 69] as const;

const DEMO_SHIFTS = PLAYERS.map(({ playerId, nickname, team, role }, i) => {
  const ratingBefore = RATINGS_BEFORE[i] ?? null;
  // Le dernier n'avait que des escales : il n'a plus de note.
  const ratingAfter = i === PLAYERS.length - 1 ? null : (RATINGS[i] ?? null);
  return aShift({
    playerId,
    nickname,
    teamTag: team,
    dominantRole: role,
    ratingBefore,
    ratingAfter,
    tierBefore: ratingBefore === null ? null : tierOf(ratingBefore),
    tierAfter: ratingAfter === null ? null : tierOf(ratingAfter),
  });
});

/** De `v1` à `e1_e2` : la formule en vigueur compte tout, donc chacun a déjà une note. */
const SIMULATED_SHIFTS = DEMO_SHIFTS.map((shift) =>
  shift.ratingBefore === null ? { ...shift, ratingBefore: 71, tierBefore: tierOf(71) } : shift,
);

const PATCH_NOTES = [
  aPatchNote({
    patchNoteId: 'n-2',
    formulaNumber: 2,
    publishedAt: '2026-12-10T18:00:00.000Z',
    title: 'Les escales comptent moins',
    reason: 'Une règle inventée, pour les captures.\n\nElle tient en deux paragraphes.',
    changeBefore: 'Escale : poids 2',
    changeAfter: 'Escale : poids 1',
    shifts: DEMO_SHIFTS,
  }),
  aPatchNote({ publishedAt: '2026-08-20T18:00:00.000Z', betweenSeasons: true, shifts: [] }),
];

/** Les titulaires d'une équipe de ligue, avec cinq parties chacun dans la saison. */
const sheetStarters = (tag: string) =>
  PLAYERS.filter(({ team }) => team === tag).map(({ playerId, nickname, champion, line }) =>
    aStarter(nickname, entries.find((entry) => entry.playerId === playerId) ?? null, {
      playerId,
      performances: [1, 2, 3, 4, 5].map((matchNumber) => ({
        champion: matchNumber % 2 === 0 ? 'KSante' : champion,
        editionId: 'e-1',
        editionDate: '2026-11-21',
        matchNumber,
        result: (matchNumber + line) % 3 === 0 ? 'loss' : 'win',
        kills: 4,
        deaths: 3,
        assists: 7,
      })),
      eventMvps: nickname === 'Misaine' ? 1 : 0,
    }),
  );

/** Un match de ligue joué par les Phares contre les Marées, vu par les Phares. */
const aPastMatch = (matchNumber: number, won: boolean, isFinal = false) => ({
  matchId: `m-${String(matchNumber)}`,
  matchNumber,
  matchday: isFinal ? null : matchNumber,
  isFinal,
  editionId: 'e-finie',
  editionName: 'Ligue des Gardiens du Grand Large',
  editionDate: '2026-10-03',
  editionType: 'league_div2' as const,
  won,
});
const PAST_MATCHES = [aPastMatch(1, false), aPastMatch(2, true), aPastMatch(3, true, true)];

const [MAREES, PHARES, GARDIENS] = LEAGUE_TEAMS;

/** La fiche des Phares contre les Marées, puis ses cas limites. */
const SHEET = aCommentatorSheet({
  edition: { editionId: 'e-2', name: 'Ligue des Marées' },
  matchday: 4,
  teams: [
    { ...(PHARES && { team: PHARES }), starters: sheetStarters('PHA'), matches: PAST_MATCHES },
    {
      ...(MAREES && { team: MAREES }),
      starters: sheetStarters('MAR'),
      matches: PAST_MATCHES.map((match) => ({ ...match, won: !match.won })),
    },
  ],
});
const withoutCards = (tag: string) =>
  sheetStarters(tag).map((starter) => ({ ...starter, card: null, performances: [], eventMvps: 0 }));

/** Ce que montrent les petites cartes : jusqu'à trois badges. */
const ON_CARD: CardDetails['badges'] = [
  { kind: 'champion', count: 1 },
  { kind: 'flawless', count: 2 },
  { kind: 'attendee', count: 2 },
];

/** Les cartes des dix joueurs : l'allure que leur palier permet (ADR 0055), ou aucune. */
const CARD_DETAILS: Readonly<Record<string, CardDetails>> = {
  // Élite sans fond choisi : sa photo remplit la carte.
  'p-PHA-0': { champions: ['Ornn', 'Garen', 'Gnar'], title: 'shadowblade', badges: ON_CARD },
  // Comme sur son profil : trois champions, et aucun choix.
  'p-lanterne': { champions: LANTERNE.season?.topChampions ?? [], badges: ON_CARD },
  'p-PHA-2': {
    champions: ['Ahri', 'Syndra', 'Orianna'],
    title: 'architect',
    badges: ON_CARD.slice(1),
  },
  'p-PHA-3': { champions: ['Ashe', 'Jinx'], title: 'kingmaker' },
  // Ni champion ni choix : la carte reste propre.
  'p-PHA-4': { champions: [] },
  'p-MAR-0': { champions: ['Gnar', 'Ornn', 'Sett'], title: 'regular' },
};

/** Des joueurs inventés de la page Joueurs, de cette note en descendant. */
const galleryPlayers = (nicknames: readonly string[], best: number, games: number) =>
  nicknames.map((nickname, i) => {
    const rating = best - i;
    const role = ROLES[i % ROLES.length] ?? 'TOP';
    const teamTag = [null, 'PHA', 'MAR', 'VNT', 'GGL'][i % 5] ?? null;
    const tier = tierOf(rating);
    return aGalleryPlayer({ nickname, rating, tier, role, teamTag, games });
  });

/** Assez de joueurs cette saison pour en replier deux, et des absents depuis une ou deux saisons. */
const GALLERY_SEASONS = [
  aGallerySeason({
    players: [
      ...entries.map((entry) => aGalleryPlayer(entry)),
      ...galleryPlayers(
        ['Matelot', 'Embrun', 'Tribord', 'Artimon', 'Foc', 'Proue', 'Tangon', 'Grappin'],
        78,
        12,
      ),
      ...galleryPlayers(
        ['Drisse', 'Corsaire', 'Écoutille', 'Balise', 'Noroît', 'Perroquet', 'Gréement', 'Vergue'],
        68,
        3,
      ),
    ],
  }),
  aGallerySeason({
    seasonId: 's-2',
    name: 'Saison 2',
    closed: true,
    players: galleryPlayers(['Sextant', 'Mousse'], 70, 9),
  }),
  aGallerySeason({
    seasonId: 's-1',
    name: 'Saison 1',
    closed: true,
    players: galleryPlayers(['Sirocco', 'Goéland'], 86, 24),
  }),
];

/** Une photo inventée : deux formes et deux couleurs, dans l'adresse même, sans rien charger. */
const aDemoPhoto = (sky: string, sea: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${sky}"/><circle cx="32" cy="26" r="12" fill="#f4e3c1"/><path d="M8 64c4-18 44-18 48 0z" fill="${sea}"/></svg>`,
  )}`;

/** Une partie des joueurs a une photo ; les autres gardent leurs initiales, côte à côte. */
const DEMO_PHOTOS: Readonly<Record<string, string>> = {
  'p-lanterne': aDemoPhoto('#24507a', '#c2553a'),
  'p-fanal': aDemoPhoto('#5a2f6b', '#2f8f83'),
  'p-PHA-0': aDemoPhoto('#7a5a24', '#28415e'),
  // La pire photo pour le texte d'une carte : presque blanche.
  'p-carte-elite-photo-claire': aDemoPhoto('#ffffff', '#f3efe6'),
  'p-MAR-2': aDemoPhoto('#2f6b4a', '#8a3352'),
  'p-MAR-3': aDemoPhoto('#8a4b2a', '#33406b'),
};

/** Des logos inventés, repris de la maquette. Le Grand Large n'en a pas : son tag le remplace. */
const aDemoLogo = (drawing: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 112">${drawing}</svg>`,
  )}`;
const DEMO_LOGOS: Readonly<Record<string, string>> = {
  't-PHA': aDemoLogo(
    '<path fill="#0f3b33" d="M0 0h100v112H0z"/><path fill="#f4d58a" d="M50 27 0 8v32zM50 27l50-19v32zM46 23h8v9h-8z"/><path fill="#eafaf4" d="M42 36h16l7 48H35zM38 20l12-10 12 10v14H41V20z"/><path fill="#5dcaa5" d="M40.5 47h19l1.5 11H39zM37.5 69h25l1.5 11H36z"/>',
  ),
  't-MAR': aDemoLogo(
    '<path fill="#4a1830" d="M0 0h100v112H0z"/><circle cx="50" cy="32" r="19" fill="#fbdbe6"/><path fill="#ed93b1" d="M0 48q12-13 25 0t25 0 25 0 25 0v64H0z"/><path fill="#b9527a" d="M0 64q12-13 25 0t25 0 25 0 25 0v48H0z"/><path fill="#7c2d4f" d="M0 80q12-13 25 0t25 0 25 0 25 0v32H0z"/>',
  ),
  // Sur fond transparent : la teinte de l'équipe se voit derrière.
  't-VNT': aDemoLogo(
    '<g fill="none" stroke="#f7c46a" stroke-width="8" stroke-linecap="round"><path d="M16 38h42a12 12 0 1 0-12-12M16 54h58a12 12 0 1 1-12 12M28 70h18a10 10 0 1 1-10 10"/></g>',
  ),
};

/** Une page par état de la grande carte (#285), à l'adresse `/player/p-carte-<nom>`. */
const aCardState = (
  name: string,
  rating: number,
  {
    games = 23,
    badges = BADGES,
    background = null,
    ...profile
  }: Partial<PlayerProfile> & {
    readonly games?: number;
    readonly badges?: readonly BadgeWinView[];
    readonly background?: CardBackground | null;
  } = {},
) => {
  const season = LANTERNE.season && { ...LANTERNE.season, rating, tier: tierOf(rating), games };
  const shown = aProfile({
    playerId: `p-carte-${name}`,
    nickname: 'Artimon',
    teamColor: '#3fb8c9',
    season,
    ...profile,
  });
  const look = { title: 'vanguard' as const, background };
  const customization = {
    look,
    chosenBadges: [],
    mainRiotId: null,
    career: aDemoCareer(shown),
  };
  return { [shown.playerId]: { profile: shown, matches: [], customization, badges } };
};
const CARD_STATES: SiteData['players'] = {
  ...aCardState('bronze', 64),
  ...aCardState('argent', 74),
  ...aCardState('or', 84),
  ...aCardState('elite-photo-claire', 95),
  ...aCardState('elite-sans-photo', 95),
  ...aCardState('sans-equipe', 74, {
    teamTag: null,
    teamName: null,
    teamColor: null,
    games: 1,
    badges: FIRST_NIGHT_BADGES,
  }),
  ...aCardState('noms-longs', 84, {
    nickname: 'Apprentitimonierdugrandlarge',
    teamTag: 'GGL',
    teamName: 'Les Gardiens du Grand Large',
    seasonName: 'Saison des grandes marées d’automne',
    badges: LONG_BADGES,
  }),
  ...aCardState('fond-badges-longs', 95, { background: 'desert', badges: LONG_BADGES }),
};

/** Une seule soirée, sans équipe ; et un joueur absent cette saison. */
const APPRENTICE_FOR_NOROIT = {
  Noroît: { playerId: 'p-apprenti', nickname: 'Apprentitimonierdugrandlarge' },
};
const VIGIE_BETWEEN_SEASONS = { Vigie: { playerId: 'p-vigie', nickname: 'Vigie' } };

const SITE = {
  photos: DEMO_PHOTOS,
  logos: DEMO_LOGOS,
  cardDetails: CARD_DETAILS,
  patchNotes: PATCH_NOTES,
  sheets: {
    'e-2/t-PHA/t-MAR': SHEET,
    // Les Gardiens : un nom très long, trois titulaires, dont deux au même rôle.
    'e-2/t-GGL/t-MAR': {
      ...SHEET,
      teams: [
        {
          team: GARDIENS ?? SHEET.teams[0].team,
          starters: [
            aStarter('Balise', { role: 'TOP', rating: 74, kda: 2.5 }),
            aStarter('Apprentitimonierdugrandlarge', { role: 'JGL', rating: 93, kda: 7.1 }),
            aStarter('Noroît', { role: 'JGL', rating: 61, kda: 1.4, games: 4 }),
          ],
          matches: [],
        },
        SHEET.teams[1],
      ],
    },
    // Le début d'une saison : personne n'a encore de note.
    'e-2/t-PHA/t-GGL': {
      ...SHEET,
      teams: [
        { ...SHEET.teams[0], starters: withoutCards('PHA') },
        { ...SHEET.teams[1], starters: withoutCards('MAR'), matches: [] },
      ],
    },
    'e-2/t-MAR/t-PHA': {
      ...SHEET,
      teams: [
        { ...SHEET.teams[1], starters: withoutCards('MAR') },
        { ...SHEET.teams[0], starters: withoutCards('PHA') },
      ],
      cardsUnread: true,
      matchesUnread: true,
    },
  },
  teams: {
    't-PHA': aTeam({
      teamId: 't-PHA',
      divisions: ['div2'],
      league: {
        edition: HOME_LEAGUE,
        matches: LEAGUE_MATCHES,
        teamColors: LEAGUE_TEAMS,
        scheduledMatches: SCHEDULED,
      },
      roster: [
        ...TEAM_ROSTER,
        { playerId: 'p-Grappin', nickname: 'Grappin', status: 'sub', card: null },
        { playerId: 'p-coach', nickname: 'Amiral', status: 'coach', card: null },
      ],
      matches: PHARES_MATCHES,
      tiers: new Map(PLAYERS.map(({ playerId }, i) => [playerId, tierOf(RATINGS[i] ?? 60)])),
      hiddenPlayerIds: new Set(['p-Balise']),
      teamColors: LEAGUE_TEAMS,
    }),
    't-archivee': aTeam({
      tag: 'GGL',
      name: 'Les Gardiens du Grand Large',
      color: null,
      archived: true,
      matches: [
        aTeamMatch({
          teamA: 'GGL',
          won: false,
          winnerTeam: 'MAR',
          lines: toMatches(aDemoMatch(1, ['GGL', 'MAR'], 'MAR'))[0]?.lines ?? [],
          performances: [aTeamPerformance('Récif', { team: 'GGL', result: 'loss' })],
        }),
      ],
    }),
    't-vide': aTeam({ tag: 'NEU', name: 'Neuve', color: null, divisions: [] }),
  },
  registrations: () => Promise.resolve(REGISTERED),
  leaderboard: { seasonName: 'Saison 3', entries, teamColors: LEAGUE_TEAMS },
  // La révélation n'en a aucun : sa carte reste propre.
  seasonCardDetails: {
    's-2/p-PHA-0': { champions: ['Ornn', 'Garen', 'Gnar'], badges: ON_CARD },
    's-2/p-lanterne': { champions: ['Thresh', 'Leona'], badges: ON_CARD },
    's-2/Sextant': { champions: ['Ahri', 'Syndra'], badges: ON_CARD.slice(1) },
    's-1/Sirocco': { champions: ['Thresh', 'Leona', 'Lulu'], badges: ON_CARD },
  },
  reviews: {
    's-3/p-lanterne': {
      startRating: 61,
      bestEdition: { name: 'ArrakIn House #5', gain: 14 },
      position: { rank: 3, rankedPlayers: 10 },
      eventMvpTitles: 1,
    },
  },
  gallery: { seasons: GALLERY_SEASONS, teamColors: LEAGUE_TEAMS },
  // Les joueurs de la saison, Matelot, et un absent depuis la saison 1.
  quickSearch: {
    players: [
      ...entries.map((e) => aSearchablePlayer({ ...e, seasonName: 'Saison 3' })),
      aSearchablePlayer({ playerId: 'p-matelot', nickname: 'Matelot', role: 'JGL', rating: 78 }),
      aSearchablePlayer({
        playerId: 'p-vigie',
        nickname: 'Vigie',
        role: 'JGL',
        rating: 86,
        tier: 'gold',
        seasonName: 'Saison 1',
      }),
    ],
    teams: LEAGUE_TEAMS.map(({ id, ...team }) => aSearchableTeam({ ...team, teamId: id })),
    editions: [
      aSearchableEdition({ editionId: 'e-2', name: 'Ligue des Marées', date: '2026-12-04' }),
      aSearchableEdition({ editionId: 'e-1' }),
    ],
  },
  listedEditions: [
    aListedEdition({
      editionId: 'e-2',
      name: 'Ligue des Marées',
      type: 'league_div2',
      date: '2026-12-04',
      subtitle: 'Phase régulière',
      streamed: true,
      hasPublishedResults: true,
      lastMatchday: 2,
    }),
    aListedEdition({
      editionId: 'e-noel',
      name: 'Tournoi de Noël',
      type: 'tournament',
      date: '2026-12-20',
      startTime: '20:00',
      subtitle: 'Édition spéciale fêtes',
      bannerPattern: 'snow',
      streamed: true,
    }),
    aListedEdition({
      name: 'LAN des gardiens de phare et de tous les équipages du grand large',
      type: 'lan',
      date: '2027-02-13',
      startTime: '10:00',
      location: 'Port-Louis',
      subtitle: 'LAN communautaire, 40 places',
    }),
    aListedEdition({ name: 'Fête du port', type: 'external_event', date: '2027-09-18' }),
    aListedEdition({
      editionId: 'e-1',
      name: 'ArrakIn House #5',
      date: '2026-11-21',
      subtitle: 'Nuit des lanternes',
      streamed: true,
      hasPublishedResults: true,
      hasPublishedFinal: true,
      finalGames: [{ matchNumber: 8, winnerTeam: 'Demacia', isFinal: true }],
      eventMvp: 'Hauban',
    }),
    aListedEdition({
      name: 'Ligue des Phares',
      type: 'league_div1',
      date: '2026-10-03',
      streamed: true,
      hasPublishedResults: true,
      hasPublishedFinal: true,
      finalGames: [{ matchNumber: 12, winnerTeam: 'Les Phares', isFinal: true }],
      eventMvp: 'Capitaine-au-long-cours',
    }),
    aListedEdition({
      editionId: 'e-lan',
      name: 'LAN d’été',
      type: 'external_lan',
      date: '2026-07-11',
      location: 'Port-Louis',
      subtitle: 'Déplacement Arrakis',
      arrakisWon: true,
    }),
    // Sans finale, mais sa saison est clôturée : terminée, sans vainqueur.
    aListedEdition({
      name: 'Ligue des Embruns',
      type: 'league_div1',
      date: '2025-03-10',
      seasonClosed: true,
      hasPublishedResults: true,
      lastMatchday: 5,
    }),
    // Ni finale, ni MVP : la ligne ne montre pas de résultat.
    aListedEdition({
      name: 'ArrakIn House #1',
      date: '2025-04-11',
      subtitle: 'Ouverture de saison',
      bannerPattern: 'ice',
      hasPublishedResults: true,
    }),
  ],
  players: {
    ...CARD_STATES,
    'p-lanterne': {
      profile: LANTERNE,
      matches: LANTERNE_MATCHES,
      seasons: [
        ...(LANTERNE.season
          ? [{ seasonId: 's-3', name: 'Saison 3', rating: LANTERNE.season }]
          : []),
        LANTERNE_IN_SEASON_2,
        LANTERNE_IN_SEASON_1,
      ],
      teams: TEAM_COLORS,
      timeline: TIMELINE,
      badges: BADGES,
    },
    'p-fanal': {
      profile: FANAL,
      matches: LANTERNE_MATCHES,
      customization: {
        look: { title: 'shadowblade', background: 'void' },
        chosenBadges: ['champion', 'unbeaten', 'lan'],
        mainRiotId: 'Fanal du Ponant#EUW',
        career: aDemoCareer(FANAL),
      },
      badges: BADGES,
    },
    'p-embrun': {
      profile: aProfile({
        playerId: 'p-embrun',
        nickname: 'Embrun',
        season: null,
        teamId: 't-PHA',
      }),
      matches: [],
      badges: [],
      story: { titles: [], lineups: [] },
    },
    'p-goemon': {
      profile: GOEMON,
      matches: LANTERNE_MATCHES.filter((match) => match.seasonId === null),
      customization: {
        look: NO_LOOK,
        chosenBadges: ['champion', 'lan'],
        mainRiotId: null,
        career: aDemoCareer(GOEMON),
      },
      badges: BADGES.map((badge) => ({ ...badge, seasonId: null })),
    },
    'p-apprenti': {
      profile: APPRENTI,
      matches: APPRENTI_MATCHES,
      badges: APPRENTI_MATCHES.slice(0, 1).map(({ editionId, editionName, editionDate }) =>
        aBadge({ editionId, editionName, editionDate, editionType: 'inhouse', kind: 'attendee' }),
      ),
    },
    // Une carte Bronze dont le joueur a déjà débloqué des titres.
    'p-mousse': {
      profile: MOUSSE,
      matches: LANTERNE_MATCHES,
      customization: {
        look: NO_LOOK,
        chosenBadges: [],
        mainRiotId: null,
        career: aDemoCareer(MOUSSE),
      },
      badges: FIRST_NIGHT_BADGES,
    },
  },
  editions: {
    'e-1': {
      edition: aHeader({
        subtitle: 'Nuit des lanternes',
        location: 'En ligne',
        description: 'Une soirée inventée, pour les captures.',
        url: 'https://soirees.example/arrakin-house-5',
        streamed: true,
        eventMvp: 'Hauban',
        closedAt: '2026-11-21T22:30:00.000Z',
        hasPublishedResults: true,
        hasPublishedFinal: true,
      }),
      standings,
      matches: ownMatches('e-1', INHOUSE_MATCHES, APPRENTICE_FOR_NOROIT),
      scheduledMatches: [],
      participants: [],
      eventMvpId: 'p-PHA-0',
      hiddenPlayerIds: new Set(),
      recaps: [INHOUSE_RECAP],
      cards: CARDS,
      teamColors: TEAM_COLORS,
    },
    'e-finie': {
      edition: aHeader({
        editionId: 'e-finie',
        name: 'Ligue des Phares',
        type: 'league_div1',
        date: '2026-10-03',
        subtitle: 'Phase régulière',
        streamed: true,
        eventMvp: 'Hauban',
        hasPublishedResults: true,
        hasPublishedFinal: true,
      }),
      standings,
      matches: ownMatches('e-finie', FINISHED_LEAGUE_MATCHES, VIGIE_BETWEEN_SEASONS),
      scheduledMatches: [],
      participants: [],
      // Le MVP a été archivé depuis : son nom reste du texte.
      eventMvpId: playerIdOf('Hauban'),
      hiddenPlayerIds: new Set([playerIdOf('Hauban')]),
      recaps: [],
      cards: CARDS,
      teamColors: TEAM_COLORS,
    },
    // Le tableau final entier, une rediffusion, et un récap par publication.
    'e-automne': {
      ...NO_RESULT,
      edition: aHeader({
        editionId: 'e-automne',
        name: 'Ligue d’automne',
        type: 'league_div2',
        date: '2026-10-04',
        url: 'https://www.twitch.tv/videos/123456',
        eventMvp: 'Écume',
        hasPublishedResults: true,
        hasPublishedFinal: true,
      }),
      standings,
      matches: ownMatches('e-automne', AUTUMN_MATCHES),
      eventMvpId: playerIdOf('Écume'),
      recaps: AUTUMN_RECAPS,
      cards: CARDS,
      teamColors: LEAGUE_TEAMS,
    },
    // La première soirée de la saison : personne ne monte, tout le monde est nouveau.
    'e-premiere': {
      ...NO_RESULT,
      edition: aHeader({
        editionId: 'e-premiere',
        name: 'Première soirée',
        closedAt: '2026-09-06T10:00:00.000Z',
        hasPublishedResults: true,
      }),
      standings,
      matches: ownMatches('e-premiere', INHOUSE_MATCHES.slice(0, 2)),
      recaps: [FIRST_NIGHT_RECAP],
      cards: CARDS,
    },
    // Clôturée par un admin, sans finale : ni vainqueur, ni équipe championne.
    'e-sans-vainqueur': {
      ...NO_RESULT,
      edition: aHeader({
        editionId: 'e-sans-vainqueur',
        name: 'Tournoi interrompu',
        type: 'tournament',
        closedAt: '2026-11-22T10:00:00.000Z',
        hasPublishedResults: true,
      }),
      standings,
      matches: ownMatches(
        'e-sans-vainqueur',
        INHOUSE_MATCHES.filter((match) => !match.isFinal),
      ),
      cards: CARDS,
    },
    // Hors saison : une équipe championne, mais aucune note à montrer.
    'e-hors-saison': {
      ...NO_RESULT,
      edition: aHeader({
        editionId: 'e-hors-saison',
        name: 'Soirée amicale du grand large',
        date: '2026-08-14',
        hasPublishedResults: true,
        hasPublishedFinal: true,
      }),
      standings,
      matches: ownMatches('e-hors-saison', INHOUSE_MATCHES, {
        ...VIGIE_BETWEEN_SEASONS,
        Goémon: { playerId: 'p-corsaire', nickname: 'Corsaire' },
      }),
    },
    // Un champion archivé n'a plus de carte : il garde sa place entre les autres.
    'e-champion-archive': {
      ...NO_RESULT,
      edition: aHeader({
        editionId: 'e-champion-archive',
        name: 'Ligue des Récifs',
        type: 'league_div1',
        date: '2026-09-05',
        hasPublishedResults: true,
        hasPublishedFinal: true,
      }),
      standings,
      matches: ownMatches('e-champion-archive', FINISHED_LEAGUE_MATCHES),
      cards: CARDS.filter((card) => card.playerId !== 'p-lanterne'),
    },
    // Les cartes n'ont pas pu être lues : la page le dit.
    'e-cartes-illisibles': {
      ...NO_RESULT,
      edition: aHeader({
        editionId: 'e-cartes-illisibles',
        name: 'Ligue des Brumes',
        type: 'league_div1',
        date: '2026-09-12',
        hasPublishedResults: true,
        hasPublishedFinal: true,
      }),
      standings,
      matches: ownMatches('e-cartes-illisibles', FINISHED_LEAGUE_MATCHES),
      cards: null,
    },
    'e-2': {
      ...NO_RESULT,
      edition: aHeader({
        editionId: 'e-2',
        name: 'Ligue des Marées',
        type: 'league_div2',
        date: '2026-12-04',
        subtitle: 'Phase régulière',
        streamed: true,
        hasPublishedResults: true,
      }),
      standings,
      matches: ownMatches('e-2', LEAGUE_MATCHES),
      scheduledMatches: SCHEDULED,
      cards: CARDS,
      teamColors: LEAGUE_TEAMS,
    },
    'e-series': {
      ...NO_RESULT,
      edition: aHeader({
        editionId: 'e-series',
        name: 'Coupe des Récifs',
        type: 'tournament',
        date: '2026-12-05',
        hasPublishedResults: true,
        hasPublishedFinal: true,
      }),
      standings,
      matches: ownMatches('e-series', SERIES_MATCHES),
      cards: CARDS,
      teamColors: LEAGUE_TEAMS,
    },
    // Une ligue sans match publié : toutes ses équipes sont à zéro.
    'e-ligue-neuve': {
      ...NO_RESULT,
      edition: aHeader({
        editionId: 'e-ligue-neuve',
        name: 'Ligue des Courants',
        type: 'league_div2',
        date: '2026-12-04',
        subtitle: 'Phase régulière',
      }),
      teamColors: LEAGUE_TEAMS,
    },
    'e-ih': anUpcomingInhouse({
      editionId: 'e-ih',
      subtitle: 'Nuit des lanternes',
      location: 'En ligne',
      streamed: true,
      capacity: 40,
    }),
    'e-pleine': anUpcomingInhouse({ editionId: 'e-pleine', capacity: 12 }),
    // Le jour de la soirée : la liste sans le bouton (ADR 0054).
    'e-soir': anUpcomingInhouse({
      editionId: 'e-soir',
      date: '2026-12-15',
      startTime: '23:30',
      capacity: 40,
    }),
    'e-noel': {
      ...NO_RESULT,
      edition: aHeader({
        editionId: 'e-noel',
        name: 'Tournoi de Noël',
        type: 'tournament',
        date: '2026-12-20',
        startTime: '20:00',
        subtitle: 'Édition spéciale fêtes',
        bannerPattern: 'snow',
        streamed: true,
      }),
    },
    'e-lan': {
      ...NO_RESULT,
      edition: aHeader({
        editionId: 'e-lan',
        name: 'LAN d’été',
        type: 'external_lan',
        date: '2026-07-11',
        location: 'Port-Louis',
        subtitle: 'Déplacement Arrakis',
        url: 'https://inscriptions.lan-des-gardiens-de-phare.example/2026',
        arrakisWon: true,
      }),
      // Grappin n'a pas de note dans la saison : une tuile à son nom.
      participants: [...LIGHTHOUSES, 'Grappin'].map((nickname) => ({
        playerId: playerIdOf(nickname),
        nickname,
      })),
      cards: CARDS,
    },
  },
  recapEditions: { 'r-1': 'e-1', 'r-premiere': 'e-premiere' },
} satisfies SiteData;

const SEASON_3_PAGE: SeasonPageData = {
  seasons: [SHOWN_SEASON, SEASON_2],
  season: SHOWN_SEASON,
  players: entries,
  events: { played: 3, games: 40, next: 'Tournoi de Noël' },
  previous: null,
  teamColors: LEAGUE_TEAMS,
  rewards: [
    { kind: 'seasonChampion', playerId: 'p-PHA-0' },
    { kind: 'mostImproved', playerId: 'p-lanterne', ratingBefore: 61, ratingAfter: 80 },
    { kind: 'breakthrough', playerId: 'p-PHA-2' },
    { kind: 'mostEventMvps', playerId: 'p-epave', titles: 2 },
    { kind: 'bestDuo', playerIds: ['p-PHA-0', 'p-lanterne'], games: 6, wins: 5 },
  ],
  winners: new Map([
    ...entries.map((e) => [e.playerId, { nickname: e.nickname, archived: false }] as const),
    ['p-epave', { nickname: 'Épave', archived: false }],
  ]),
};

const SEASON_4: SeasonSummary = {
  ...SHOWN_SEASON,
  seasonId: 's-4',
  name: 'Saison 4',
  plannedEndDate: null,
};

/** La page de chaque saison : en cours, close avec un archivé depuis, et sans match. */
export const DEMO_SEASONS: Readonly<Record<string, SeasonPageData>> = {
  's-3': SEASON_3_PAGE,
  's-2': {
    ...SEASON_3_PAGE,
    season: SEASON_2,
    players: entries.map((e) => (e.nickname === 'Misaine' ? { ...e, archived: true } : e)),
    events: { played: 4, games: 63, next: null },
  },
  's-4': {
    ...SEASON_3_PAGE,
    seasons: [SEASON_4, { ...SHOWN_SEASON, closed: true }, SEASON_2],
    season: SEASON_4,
    players: [],
    events: { played: 0, games: 0, next: 'ArrakIn House #6' },
    rewards: [],
    previous: { season: { ...SHOWN_SEASON, closed: true }, players: entries },
  },
};

const { editions: EDITIONS } = SITE;
/** Ses parties d'avant novembre sont de la saison 2 ; celles d'avant `secondFrom`, de la première. */
const inTheirSeason = <G extends Pick<PlayedMatch, 'seasonId' | 'editionDate'>>(
  games: readonly G[],
  secondFrom = '2026-01-01',
) =>
  games.map((game) =>
    game.seasonId !== null && game.editionDate < '2026-11-01'
      ? { ...game, seasonId: game.editionDate < secondFrom ? 's-1' : 's-2' }
      : game,
  );
/** Lanterne a joué onze parties en saison 1 : assez pour un record. */
const SECOND_SEASON_OF_LANTERNE = '2026-10-01';
const LANTERNE_HISTORY = demoHistory(EDITIONS, 'p-lanterne').map((series) => ({
  ...series,
  games: inTheirSeason(series.games, SECOND_SEASON_OF_LANTERNE),
}));

/** Le classement que lit la bannière : celui de la page Saisons. */
const DEMO_RANKING: SeasonRanking = {
  position: { rank: 3, rankedCount: PLAYERS.length },
  tiers: new Map(
    [...entries, { playerId: 'p-vigie', tier: 'bronze' as const }].map(({ playerId, tier }) => [
      playerId,
      tier,
    ]),
  ),
};
/** Le pseudo le plus long que permet Riot, parmi ceux qu'il croise le plus : seize caractères. */
const withLongName = (story: PlayerStory): PlayerStory => ({
  ...story,
  lineups: story.lineups.map((line) =>
    line.nickname === 'Grappin' ? { ...line, nickname: 'Grappindeslarges' } : line,
  ),
});
/** Une page avec les parties de son historique, ses titres et ses coéquipiers. */
const withStory = <P extends PlayerPageDraft>(page: P, matches: readonly PlayedMatch[]) => {
  const { seasons } = aPlayerPage(page);
  return {
    ...page,
    matches,
    seasons: seasons.map((season) => ({
      ...season,
      ranking: season.rating.games < 5 ? { ...DEMO_RANKING, position: null } : DEMO_RANKING,
    })),
    story: withLongName(demoStory(EDITIONS, { teams: TEAM_COLORS, badges: page.badges, matches })),
  };
};
/** Un nom de champion en deux mots, pour les largeurs étroites. */
const LANTERNE_GAMES = inTheirSeason(
  demoMatches(EDITIONS, 'p-lanterne'),
  SECOND_SEASON_OF_LANTERNE,
).map((game, i) => (i === 0 ? { ...game, champion: 'Aurelion Sol' } : game));
/** Une seule saison, déjà finie : sa carte compte les parties de son historique. */
const VIGIE_GAMES = inTheirSeason(demoMatches(EDITIONS, 'p-vigie'));
const VIGIE_SEASON = aPastSeason(
  's-2',
  'Saison 2',
  {
    games: VIGIE_GAMES.length,
    wins: VIGIE_GAMES.filter(({ result }) => result === 'win').length,
  },
  cardChampions(VIGIE_GAMES),
);
const VIGIE_HISTORY = demoHistory(EDITIONS, 'p-vigie').map((series) => ({
  ...series,
  games: inTheirSeason(series.games),
}));
export const DEMO_SITE: SiteData = {
  ...SITE,
  // Vigie n'a pas joué la saison du classement : elle s'y ajoute, avec les chiffres de la sienne.
  seasonPeers: [
    ...entries,
    { ...anEntry({ playerId: 'p-vigie', role: 'JGL', impact: 71, games: 7 }), winrate: 71 },
  ].map((entry) => ({
    ...entry,
    wins: Math.round((entry.games * entry.winrate) / 100),
    kills: entry.games * 5,
    deaths: entry.games * 3,
    assists: Math.round(entry.games * (entry.rating / 9)),
  })),
  players: {
    ...SITE.players,
    'p-lanterne': withStory(SITE.players['p-lanterne'], LANTERNE_GAMES),
    'p-apprenti': withStory(SITE.players['p-apprenti'], demoMatches(EDITIONS, 'p-apprenti')),
    'p-corsaire': withStory(
      { profile: CORSAIRE, matches: [], teams: TEAM_COLORS, badges: OFF_SEASON_BADGES },
      demoMatches(EDITIONS, 'p-corsaire'),
    ),
    // Ce que montre un profil entre deux saisons.
    'p-vigie': withStory(
      { profile: VIGIE, matches: [], seasons: [VIGIE_SEASON], teams: TEAM_COLORS },
      VIGIE_GAMES,
    ),
  },
  histories: {
    'p-lanterne': LANTERNE_HISTORY,
    'p-fanal': LANTERNE_HISTORY,
    'p-mousse': LANTERNE_HISTORY,
    'p-apprenti': demoHistory(EDITIONS, 'p-apprenti'),
    'p-corsaire': demoHistory(EDITIONS, 'p-corsaire'),
    'p-vigie': VIGIE_HISTORY,
  },
  historyGames: demoGames(EDITIONS),
};

/** Les éditions de l'accueil, autour de la prochaine. */
const HOME_AGENDA = [
  HOME_LEAGUE,
  // Sans finale, d'une saison clôturée : l'accueil n'en parle pas.
  aHeader({
    editionId: 'e-embruns',
    name: 'Ligue des Embruns',
    type: 'league_div1',
    date: '2025-03-10',
    seasonClosed: true,
    hasPublishedResults: true,
  }),
  aHeader({
    editionId: 'e-lan-2',
    name: 'LAN d’hiver',
    type: 'lan',
    date: '2027-02-13',
    startTime: '10:00',
  }),
  aHeader({
    editionId: 'e-port',
    name: 'Fête du port',
    type: 'external_event',
    date: '2027-04-03',
  }),
];
const HOME_INHOUSE = aHeader({
  editionId: 'e-ih',
  name: 'ArrakIn House #6',
  date: '2026-12-20',
  startTime: '21:00',
  subtitle: 'Nuit des lanternes',
  streamed: true,
  capacity: 40,
});
/** Le dernier récap : six joueurs montent, l'accueil en montre cinq. */
const HOME_RECAP = aHomeRecap({
  eventMvp: { playerId: 'p-lanterne', nickname: 'Lanterne' },
  newcomerCount: 1,
  newcomers: demoNewcomers(['Grappin', 68]),
  risers: (
    [
      ['Misaine', 72, 86],
      ['Capitaine-au-long-cours', 54, 66],
      ['Boussole', 69, 78],
      ['Cabestan', 60, 69],
      ['Hauban', 84, 91],
      ['Vigie', 73, 75],
    ] as const
  ).map(([nickname, ratingBefore, ratingAfter]) => ({
    playerId: playerIdOf(nickname),
    nickname,
    ratingBefore,
    ratingAfter,
    tier: tierOf(ratingAfter),
    tierUp: tierOf(ratingAfter) !== tierOf(ratingBefore),
  })),
});
const HOME: HomeData = {
  editions: [HOME_INHOUSE, ...HOME_AGENDA],
  seasonName: 'Saison 3',
  players: entries,
  teamColors: LEAGUE_TEAMS,
  plannedEndDate: '2026-12-31',
  lastRecap: HOME_RECAP,
  playedEditions: [{ matchCount: 7 }, { matchCount: 7 }, { matchCount: 12 }],
  mostEventMvps: { playerId: 'p-epave', nickname: 'Épave', archived: false, titles: 2 },
  league: { edition: HOME_LEAGUE, matches: LEAGUE_MATCHES, teamColors: LEAGUE_TEAMS },
  scheduledMatches: SCHEDULED,
  seasonUnread: false,
  leagueUnread: false,
};

/** La chaîne en direct dans un état de l'accueil ; personne dans les autres. */
export const DEMO_LIVE: Readonly<Record<string, readonly LiveStream[]>> = {
  'en-direct': [
    {
      channel: 'phares_tv',
      title: 'Ligue des Marées · J3 : les Phares contre les Marées, en direct du grand large',
    },
  ],
};

/** Les états de l'accueil, choisis par `/?home=`. */
export const DEMO_HOMES: Readonly<Record<string, HomeData>> = {
  inhouse: HOME,
  'en-direct': {
    ...HOME,
    scheduledMatches: [aDemoScheduled(3, '2026-12-15T20:00:00.000Z', ['PHA', 'MAR']), ...SCHEDULED],
  },
  'sans-inscription': {
    ...HOME,
    editions: [
      aHeader({
        editionId: 'e-noel',
        name: 'Tournoi de Noël de tous les équipages du grand large',
        type: 'tournament',
        date: '2026-12-20',
        startTime: '20:00',
        subtitle: 'Édition spéciale fêtes',
        streamed: true,
      }),
      ...HOME_AGENDA,
    ],
  },
  'jour-j': {
    ...HOME,
    editions: [{ ...HOME_INHOUSE, date: '2026-12-15', startTime: '23:30' }, ...HOME_AGENDA],
  },
  'aucun-evenement': { ...HOME, editions: [], plannedEndDate: null, league: null },
  'saison-sans-match': {
    ...HOME,
    editions: HOME.editions.filter((edition) => edition !== HOME_LEAGUE),
    players: [],
    playedEditions: [],
    mostEventMvps: null,
    league: null,
  },
  'sans-recap': { ...HOME, lastRecap: null },
  // Une journée de ligue : ni vainqueur, ni MVP ; et un nom d'édition très long.
  'recap-journee': {
    ...HOME,
    lastRecap: {
      ...HOME_RECAP,
      editionName: 'Ligue des Gardiens de phare du grand large',
      winnerTeam: null,
      final: null,
      eventMvp: null,
      eventMvpRole: null,
      newcomerCount: 0,
      newcomers: [],
      risers: HOME_RECAP.risers.slice(0, 2),
    },
  },
  'premiere-soiree': { ...HOME, lastRecap: FIRST_NIGHT_RECAP },
  // Un nom d'équipe et un pseudo très longs ; personne ne monte.
  'recap-noms-longs': {
    ...HOME,
    lastRecap: {
      ...HOME_RECAP,
      winnerTeam: 'Les Gardiens du Grand Large',
      final: { winner: 'Les Gardiens du Grand Large', loser: 'Targon', wins: 1, losses: 0 },
      eventMvp: { playerId: 'p-apprenti', nickname: 'Apprentitimonierdugrandlarge' },
      risers: [],
      // Une base sans la vue des nouveaux : leur nombre, sans leurs noms (ADR 0070).
      newcomers: [],
    },
  },
  'deux-classes': { ...HOME, players: entries.slice(0, 2) },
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

/** Un admin inventé dont la session est enregistrée, avec cette carte. */
const signedInWith = (card: () => Promise<MyCard | null>): AuthSource => ({
  ...NOBODY,
  hasSavedSession: () => true,
  currentUser: () =>
    Promise.resolve({ accountId: 'u-1', name: 'Gardien', role: 'admin', adminExpired: false }),
  myCard: card,
});
const myCard = (nickname: string, seasonRating: MyCard['seasonRating']) => () =>
  Promise.resolve({ playerId: 'p-lanterne', nickname, seasonRating });

const FANAL_CARD = signedInWith(() =>
  Promise.resolve({
    playerId: 'p-fanal',
    nickname: 'Fanal',
    seasonRating: { rating: 93, tier: 'elite' },
  }),
);
const FANAL_CHOICES: AuthSource = {
  ...FANAL_CARD,
  myCustomization: () =>
    Promise.resolve({
      look: { title: 'shadowblade', background: 'void' },
      riotAccounts: [
        { riotId: 'Fanal du Ponant#EUW', main: true },
        { riotId: 'Seize caractères#12345', main: false },
      ],
    }),
};

/** Les comptes des captures, choisis par `?account=` ; sans lui, un visiteur. */
export const DEMO_ACCOUNTS: Readonly<Record<string, AuthSource>> = {
  carte: signedInWith(myCard('Lanterne', { rating: 80, tier: 'gold' })),
  inscrit: {
    ...signedInWith(myCard('Lanterne', { rating: 80, tier: 'gold' })),
    myRegistration: () => Promise.resolve('JGL'),
  },
  /** Sa carte est Élite : il la personnalise (ADR 0055). */
  fanal: FANAL_CHOICES,
  /** Ce qui peut mal se passer dans sa fenêtre. */
  'fanal-panne': { ...FANAL_CARD, myCustomization: () => Promise.reject(new Error('Panne.')) },
  'fanal-expire': {
    ...FANAL_CARD,
    myCustomization: () => Promise.reject(new CommandFailed('Expirée.', 'unauthenticated')),
  },
  'fanal-refus': {
    ...FANAL_CHOICES,
    customizeCard: () => Promise.reject(new CommandFailed('Refus.', 'option_locked')),
  },
  /** Sa carte est Bronze, et il n'a encore rien choisi. */
  mousse: {
    ...signedInWith(() =>
      Promise.resolve({
        playerId: 'p-mousse',
        nickname: 'Mousse',
        seasonRating: { rating: 66, tier: 'bronze' },
      }),
    ),
    myCustomization: () => Promise.resolve({ look: NO_LOOK, riotAccounts: [] }),
  },
  /** Il n'a pas de carte cette saison. */
  goemon: {
    ...signedInWith(() =>
      Promise.resolve({ playerId: 'p-goemon', nickname: 'Goémon', seasonRating: null }),
    ),
    myCustomization: () => Promise.resolve({ look: NO_LOOK, riotAccounts: [] }),
  },
  'hors-discord': {
    ...signedInWith(() => Promise.resolve(null)),
    currentUser: () =>
      Promise.resolve({ accountId: 'u-3', name: 'Hublot', role: null, adminExpired: false }),
  },
  'sans-carte': signedInWith(() => Promise.resolve(null)),
  'sans-note': signedInWith(myCard('Lanterne', null)),
  'pseudo-long': signedInWith(
    myCard('Apprentitimonierdugrandlarge', { rating: 91, tier: 'elite' }),
  ),
  indisponible: signedInWith(() => Promise.reject(new Error('Fonction absente.'))),
  'en-attente': signedInWith(() => new Promise<never>(() => undefined)),
  /** Le compte lui-même ne se lit pas : jamais de réponse, ou un refus. */
  'compte-en-attente': { ...NOBODY, currentUser: () => new Promise<never>(() => undefined) },
  'compte-en-panne': { ...NOBODY, currentUser: () => Promise.reject(new Error('Réseau coupé.')) },
  'deconnexion-refusee': {
    ...signedInWith(myCard('Lanterne', { rating: 80, tier: 'gold' })),
    signOut: () => Promise.reject(new Error('Réseau coupé.')),
  },
};

/** Une In House telle que le formulaire de l'admin la lit : ce soir pour `e-soir` et `e-jouee`, sinon à venir. */
const anAdminInhouse = (editionId: string): NonNullable<EditionForm['edition']> => ({
  name: 'Soirée des Brumes',
  subtitle: 'Nuit sans lune',
  type: 'inhouse',
  date: ['e-soir', 'e-jouee'].includes(editionId) ? '2026-12-15' : '2026-12-22',
  startTime: '20:30',
  seasonId: 's-3',
  prestige: 'normal',
  location: null,
  url: null,
  description: null,
  bannerPattern: null,
  streamed: false,
  capacity: 20,
  arrakisWon: null,
  participantIds: [],
  version: 1,
  closedAt: null,
  eventMvpPlayerId: null,
});

/** Une ligue déjà jouée, dans une saison clôturée : son MVP de soirée se change encore (#152). */
const ADMIN_LEAGUE: NonNullable<EditionForm['edition']> = {
  ...anAdminInhouse('e-ligue'),
  name: 'Ligue des Marées',
  subtitle: null,
  type: 'league_div1',
  date: '2026-06-12',
  seasonId: 's-2',
  capacity: null,
  eventMvpPlayerId: playerIdOf('Capitaine-au-long-cours'),
};

/** Une ligue en cours, dont un admin saisit les matchs à venir (ADR 0062). */
const ADMIN_ONGOING_LEAGUE: NonNullable<EditionForm['edition']> = {
  ...ADMIN_LEAGUE,
  type: 'league_div2',
  date: '2026-12-04',
  seasonId: 's-3',
  eventMvpPlayerId: null,
};

/** Son match publié, joué par les dix joueurs inventés. */
const ADMIN_LEAGUE_MATCH = anEditionMatch({
  winnerTeam: 'PHA',
  performances: anEditionMatch().performances.map((performance) => {
    const team = performance.side === 'A' ? 'PHA' : 'MAR';
    const player = PLAYERS.find((p) => p.team === team && p.line === performance.line);
    return {
      ...performance,
      team,
      playerId: player?.playerId ?? performance.playerId,
      result: team === 'PHA' ? 'win' : 'loss',
    };
  }),
});
/** Deux noms longs qui commencent par les mêmes trois lettres : l'écu ne les distingue pas. */
const LONG_NAMES_MATCH = {
  ...ADMIN_LEAGUE_MATCH,
  matchId: 'm-2',
  matchNumber: 2,
  draft: true,
  winnerTeam: 'Gardiens du Phare',
  performances: ADMIN_LEAGUE_MATCH.performances.map((performance) => ({
    ...performance,
    team: performance.side === 'A' ? 'Gardiens du Phare' : 'Gardiens des Hautes-Marées',
  })),
};

/** Un tournoi dont une série est commencée : la saisie propose sa manche suivante (ADR 0074). */
const ADMIN_TOURNAMENT: NonNullable<EditionForm['edition']> = {
  ...ADMIN_ONGOING_LEAGUE,
  name: 'Coupe des Récifs',
  type: 'tournament',
};
const ADMIN_SERIES_MATCH = {
  ...ADMIN_LEAGUE_MATCH,
  draft: true,
  series: { id: 'serie-1', round: 'winnerSemifinal', matchday: null, bestOf: 3 } as const,
};

/** Ce que l'espace admin lit ; toute commande reste refusée. */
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
  latestRules: () => Promise.resolve({ rules: 'v1', formulaNumber: 0 }),
  simulateRules: () =>
    Promise.resolve({
      previousRules: 'v1',
      betweenSeasons: false,
      shifts: SIMULATED_SHIFTS,
      unlisted: 1,
    }),
  editionForm: (editionId) =>
    Promise.resolve({
      knowsStartTime: true,
      knowsSeries: true,
      edition:
        editionId === null
          ? null
          : editionId === 'e-ligue'
            ? ADMIN_LEAGUE
            : editionId === 'e-2'
              ? ADMIN_ONGOING_LEAGUE
              : editionId === 'e-series'
                ? ADMIN_TOURNAMENT
                : anAdminInhouse(editionId),
      seasons: [
        { id: 's-3', name: 'Saison 3', status: 'open' },
        { id: 's-2', name: 'Saison 2', status: 'closed' },
      ],
      players: PLAYERS.map(({ playerId, nickname }) => ({ id: playerId, nickname })),
    }),
  importDirectory: () => Promise.resolve({ players: [], teams: [] }),
  editionMatches: (editionId) => {
    if (editionId === 'e-ligue') return Promise.resolve([ADMIN_LEAGUE_MATCH, LONG_NAMES_MATCH]);
    if (editionId === 'e-series') return Promise.resolve([ADMIN_SERIES_MATCH]);
    return Promise.resolve(
      editionId === 'e-jouee' ? [anEditionMatch({ winnerTeam: 'Noxus' })] : [],
    );
  },
  scheduledMatches: (editionId) =>
    Promise.resolve(
      editionId === 'e-2'
        ? {
            matches: [
              { ...aDemoScheduled(2, '2026-12-11T20:00:00.000Z', ['MAR', 'PHA']), played: true },
              ...SCHEDULED.map((match) => ({ ...match, played: false })),
            ],
            teams: LEAGUE_TEAMS,
            canRule: true,
          }
        : null,
    ),
  // Ceux de la page publique, avec l'identifiant que l'admin reçoit en plus.
  registrations: (editionId) =>
    Promise.resolve(
      ['e-vide', 'e-ligue', 'e-2'].includes(editionId)
        ? []
        : REGISTERED.map(({ teamTag: _team, ...player }, i) => ({
            ...player,
            registrationId: `r-${String(i)}`,
          })),
    ),
  rosters: () =>
    Promise.resolve({
      teams: [
        { id: 't-PHA', tag: 'PHA', name: 'Phares', divisions: ['div1'], color: '#3fb8c9' },
        { id: 't-mar', tag: 'MAR', name: 'Marées', divisions: ['div2'], color: null },
      ],
      archivedTeams: [
        { id: 't-emb', tag: 'EMB', name: 'Embruns', divisions: ['div2'], color: null },
      ],
      players: PLAYERS.slice(0, 2).map(({ playerId, nickname }) => ({
        id: playerId,
        nickname,
        place: { teamId: 't-PHA', status: 'starter' as const },
      })),
    }),
  // La vraie règle du serveur, sur ce que le navigateur envoie vraiment.
  changeTeamLogo: (_teamId, image) =>
    image !== null && 'problem' in readLogo(Uint8Array.from(atob(image), (c) => c.charCodeAt(0)))
      ? Promise.reject(new CommandFailed('Logo refusé.'))
      : Promise.resolve(),
  renameTeam: () =>
    Promise.reject(new CommandFailed('« MAR » est déjà le tag de l’équipe MAR · Marées.')),
  profiles: () =>
    Promise.resolve([
      ...PLAYERS.slice(0, 2).map(({ playerId, nickname }) => ({
        id: playerId,
        nickname,
        discordUserId: null,
      })),
      { id: 'p-apprenti', nickname: 'Apprentitimonierdugrandlarge', discordUserId: null },
    ]),
  // Tout pseudo a déjà servi à un autre joueur : la question de l'homonyme se voit.
  renamePlayer: (_playerId, _nickname, homonymAccepted) =>
    homonymAccepted
      ? Promise.resolve()
      : Promise.reject(new CommandFailed('Un autre joueur porte ce pseudo.', 'homonym')),
  followedChannels: () =>
    Promise.resolve(['phares_tv', 'marees_esport', 'gardiens_du_grand_large_1']),
  lastEditionChange: () =>
    Promise.resolve({ byMe: false, adminName: 'Boussole', changedAt: '2026-12-15T19:40:00.000Z' }),
};

const DRAFT_INHOUSE: AdminEdition = {
  ...LEAGUE,
  editionId: 'e-brumes',
  name: 'Soirée des Brumes',
  type: 'inhouse',
  date: '2026-12-11',
  hasPublishedResults: false,
};

/** L'espace admin où quatre éditions attendent : deux du même nom, une d'une saison clôturée (#150). */
const SEVERAL_DRAFTS: AdminSource = {
  ...DEMO_ADMIN,
  editions: () =>
    Promise.resolve([
      LEAGUE,
      { ...DRAFT_INHOUSE, editionId: 'e-brumes-1', date: '2026-11-27' },
      DRAFT_INHOUSE,
      {
        ...DRAFT_INHOUSE,
        editionId: 'e-close',
        name: 'Coupe des Gardiens du Grand Large',
        type: 'tournament',
        date: '2026-08-30',
        season: { id: 's-2', name: 'Saison 2', status: 'closed' },
      },
    ]),
  draftMatches: () =>
    Promise.resolve([
      {
        matchNumber: 1,
        matchday: null,
        isFinal: false,
        teamA: 'PHA',
        teamB: 'MAR',
        winnerTeam: 'PHA',
      },
      {
        matchNumber: 2,
        matchday: null,
        isFinal: true,
        teamA: 'MAR',
        teamB: 'PHA',
        winnerTeam: 'MAR',
      },
    ]),
  publicationPreview: () =>
    Promise.resolve({
      version: 1,
      winnerTeam: 'MAR',
      eventMvpNickname: null,
      editionPlayers: PLAYERS.map(({ playerId, nickname }) => ({ playerId, nickname })),
      players: PLAYERS.map(({ playerId, nickname, role, team }, i) => {
        const ratingBefore = RATINGS[i] ?? 60;
        const ratingAfter = ratingBefore + (DELTAS[i] ?? 0);
        return {
          playerId,
          nickname,
          dominantRole: role,
          team,
          ratingBefore,
          ratingAfter,
          tierBefore: tierOf(ratingBefore),
          tierAfter: tierOf(ratingAfter),
        };
      }),
    }),
};

/** Les états de l'espace admin, choisis par `/admin?drafts=…`. */
export const DEMO_ADMINS: Readonly<Record<string, AdminSource>> = {
  plusieurs: SEVERAL_DRAFTS,
  'entre-saisons': {
    ...DEMO_ADMIN,
    simulateRules: () =>
      Promise.resolve({ previousRules: 'v1', betweenSeasons: true, shifts: [], unlisted: 0 }),
  },
  'sans-chaine': { ...DEMO_ADMIN, followedChannels: () => Promise.resolve([]) },
  'sans-simulation': {
    ...DEMO_ADMIN,
    simulateRules: () => Promise.reject(new Error('Fonction absente')),
  },
  attente: { ...DEMO_ADMIN, editions: () => new Promise<never>(() => undefined) },
  panne: REFUSED,
};

/** Le même site avant toute note de patch. */
export const DEMO_ORIGIN_FORMULA: SiteData = { ...DEMO_SITE, patchNotes: [] };
