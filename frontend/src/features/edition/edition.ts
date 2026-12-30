import {
  championLineup,
  editionTeams,
  highlights,
  nightRecords,
  teamKey,
  type BannerPattern,
  type EditionType,
  type MatchResult,
  type Role,
  type Round,
  type ScoringRules,
  type SeriesFact,
} from '@arrakis/backend/domain';
import type { EditionStart } from '../../shared/edition-start.ts';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import type { LeagueTableRow } from '../../shared/league-table.ts';
import type { ShownCard } from '../../shared/player-cards/CardTile.tsx';
import { compareScheduled, type ScheduledMatch } from '../../shared/scheduled-matches.ts';
import type { RecapData } from '../../shared/recap/recap.ts';
import type { SeriesRow } from '../../shared/matchup/series-rows.ts';

/** L'en-tête d'une édition (vue `edition_page_view`). */
export interface EditionHeader extends EditionStart {
  readonly editionId: string;
  readonly name: string;
  readonly type: EditionType;
  readonly subtitle: string | null;
  readonly location: string | null;
  readonly description: string | null;
  /** Le lien externe tel que l'admin l'a saisi : `externalAddress` dit s'il s'affiche. */
  readonly url: string | null;
  /** Le motif choisi par l'admin, ou null : `bannerPatternOf` donne celui à afficher. */
  readonly bannerPattern: BannerPattern | null;
  /** Diffusée sur Twitch. */
  readonly streamed: boolean;
  /** Le nombre maximal d'inscrits, ou null. */
  readonly capacity: number | null;
  /** Null si elle est hors saison. */
  readonly seasonId: string | null;
  /** Le nom de sa saison, que montrent ses cartes ; null si elle est hors saison. */
  readonly seasonName: string | null;
  /** Sa saison est clôturée : elle est terminée (ADR 0069). */
  readonly seasonClosed: boolean;
  /** Pour un événement externe : la victoire déclarée par l'admin. */
  readonly arrakisWon: boolean | null;
  readonly eventMvp: string | null;
  /** Date de la clôture par un admin, ou null (ADR 0013). */
  readonly closedAt: string | null;
  /** L'édition a-t-elle des matchs publiés, et parmi eux son match final ? */
  readonly hasPublishedResults: boolean;
  readonly hasPublishedFinal: boolean;
  /** Son barème, ou l'officiel ; null tant que la base en ligne ne le donne pas. */
  readonly scoring: ScoringRules | null;
}

/** Une ligne du classement de soirée (vue `edition_standings_view`), calculée par la base. */
export interface StandingRow {
  readonly playerId: string;
  readonly nickname: string;
  readonly rank: number;
  readonly team: string;
  readonly role: Role;
  readonly champion: string;
  readonly wins: number;
  readonly losses: number;
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
  readonly isEventMvp: boolean;
  readonly resultPoints: number;
  readonly statPoints: number;
  readonly mvpPoints: number;
  readonly points: number;
}

/** Un joueur dans un match (une ligne de la vue `edition_matches_view`). */
export interface MatchPlayerRow {
  readonly matchId: string;
  readonly matchNumber: number;
  readonly matchday: number | null;
  readonly isFinal: boolean;
  readonly durationSeconds: number;
  readonly winnerTeam: string;
  readonly mvp: string | null;
  readonly line: number;
  readonly side: 'A' | 'B';
  readonly playerId: string;
  readonly nickname: string;
  readonly team: string;
  readonly role: Role;
  readonly champion: string;
  readonly result: MatchResult;
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
  /** Absent tant que la base en ligne n'a pas la migration de l'or (ticket #282). */
  readonly gold?: number;
  /** Sa série ; absente d'un ancien match, ou d'une base sans les séries (ADR 0074). */
  readonly series?: SeriesFact;
}

export type MatchPlayer = Pick<
  MatchPlayerRow,
  'playerId' | 'nickname' | 'champion' | 'result' | 'kills' | 'deaths' | 'assists' | 'gold'
>;

/** Un match : ses deux équipes et ses lignes de rôle, de TOP à SUP. */
export interface EditionMatch {
  readonly matchId: string;
  readonly matchNumber: number;
  readonly matchday: number | null;
  readonly isFinal: boolean;
  readonly durationSeconds: number;
  readonly winnerTeam: string;
  readonly mvp: string | null;
  readonly teamA: string;
  readonly teamB: string;
  /** Sa série ; absente d'un ancien match (ADR 0074). */
  readonly series?: SeriesFact;
  readonly lines: readonly {
    readonly role: Role;
    readonly a: MatchPlayer | null;
    readonly b: MatchPlayer | null;
  }[];
}

export interface EditionPageData {
  readonly edition: EditionHeader;
  readonly standings: readonly StandingRow[];
  readonly matches: readonly EditionMatch[];
  /** Les matchs à venir d'une ligue qui restent à jouer ; vide si leur lecture échoue. */
  readonly scheduledMatches: readonly ScheduledMatch[];
  readonly participants: readonly { readonly playerId: string; readonly nickname: string }[];
  /** Le profil du MVP de soirée ; null s'il n'a pas de page (archivé, fusionné) ou n'est pas lu. */
  readonly eventMvpProfileId: string | null;
  /** Ses récaps dont il reste un match, du plus récent au plus ancien ; vide si leur lecture échoue. */
  readonly recaps: readonly RecapData[];
  /** Les cartes de la saison de l'édition ; vide si elle est hors saison, null si leur lecture échoue. */
  readonly cards: readonly SeasonCard[] | null;
  /** Les équipes de l'organisation, avec leur couleur ; vide si leur lecture échoue. */
  readonly teamColors: readonly TeamWithColor[];
}

/** Ce que la carte d'un joueur montre d'une saison (vue `leaderboard_view`). */
export interface SeasonCard extends ShownCard {
  readonly playerId: string;
  /** Son rôle dominant dans la saison. */
  readonly role: Role;
  /** Le tag de son équipe actuelle, même pour une saison clôturée. */
  readonly teamTag: string | null;
}

/** Rassemble les lignes de la vue en matchs, dans l'ordre des numéros, chaque ligne de rôle dans l'ordre. */
export function toMatches(rows: readonly MatchPlayerRow[]): EditionMatch[] {
  return [...Map.groupBy(rows, (r) => r.matchId).values()]
    .map((players): EditionMatch => {
      const [first] = players as [MatchPlayerRow, ...MatchPlayerRow[]];
      const byLine = Map.groupBy(players, (p) => p.line);
      const lines = [...byLine.keys()]
        .sort((x, y) => x - y)
        .map((line) => {
          const pair = byLine.get(line) ?? [];
          const a = pair.find((p) => p.side === 'A') ?? null;
          const b = pair.find((p) => p.side === 'B') ?? null;
          // Une ligne de rôle a au moins un joueur : celui qui donne son rôle.
          const [someone = first] = pair;
          return { role: someone.role, a: a && player(a), b: b && player(b) };
        });
      return {
        matchId: first.matchId,
        matchNumber: first.matchNumber,
        matchday: first.matchday,
        isFinal: first.isFinal,
        durationSeconds: first.durationSeconds,
        winnerTeam: first.winnerTeam,
        mvp: first.mvp,
        teamA: players.find((p) => p.side === 'A')?.team ?? '',
        teamB: players.find((p) => p.side === 'B')?.team ?? '',
        ...(first.series && { series: first.series }),
        lines,
      };
    })
    .sort((x, y) => x.matchNumber - y.matchNumber);
}

function player(row: MatchPlayerRow): MatchPlayer {
  const { playerId, nickname, champion, result, kills, deaths, assists, gold } = row;
  const line = { playerId, nickname, champion, result, kills, deaths, assists };
  return { ...line, ...(gold !== undefined && { gold }) };
}

/**
 * L'adresse web d'un lien externe, ou null si le texte saisi n'en est pas une. Seuls http et https
 * deviennent un lien : un `javascript:` s'exécuterait au clic.
 */
export function externalAddress(url: string | null): URL | null {
  // Pas `URL.canParse` : les navigateurs d'avant 2023 ne l'ont pas.
  try {
    const address = new URL(url ?? '');
    return ['http:', 'https:'].includes(address.protocol) ? address : null;
  } catch {
    return null;
  }
}

/** Un joueur d'une équipe de l'édition, et sa carte s'il a une note dans la saison de l'édition. */
export interface TeamPlayer {
  readonly playerId: string;
  readonly nickname: string;
  readonly role: Role;
  readonly card: SeasonCard | null;
}

/** Une équipe de l'édition (`EditionTeam` du domaine), avec les notes de ses joueurs. */
export interface RatedEditionTeam {
  readonly team: string;
  readonly players: readonly TeamPlayer[];
}

type TeamFacts = Pick<EditionPageData, 'matches' | 'cards'>;

/** Un joueur dans un match, avec son équipe et son rôle. */
export type EditionPerformance = MatchPlayer & { readonly role: Role; readonly team: string };

/** Les joueurs d'un match. */
export const performancesOf = ({ lines, teamA, teamB }: EditionMatch): EditionPerformance[] =>
  lines.flatMap(({ role, a, b }) => [
    ...(a === null ? [] : [{ ...a, role, team: teamA }]),
    ...(b === null ? [] : [{ ...b, role, team: teamB }]),
  ]);

/** Donne sa carte à un joueur qui a joué l'édition. */
const withCard =
  (cards: EditionPageData['cards']) =>
  ({ playerId, nickname, role }: Omit<TeamPlayer, 'card'>): TeamPlayer => ({
    playerId,
    nickname,
    role,
    card: cards?.find((card) => card.playerId === playerId) ?? null,
  });

/** L'équipe championne (glossaire) ; null si l'édition n'a pas de vainqueur. */
export function ratedChampionLineup({ matches, cards }: TeamFacts): RatedEditionTeam | null {
  const lineup = championLineup(
    matches.map((match) => ({ ...match, performances: performancesOf(match) })),
  );
  const [first] = lineup;
  if (first === undefined) return null;
  return { team: first.team, players: lineup.map(withCard(cards)) };
}

/** Les équipes de l'édition (glossaire), vues dans ses matchs. */
export function ratedEditionTeams({ matches, cards }: TeamFacts): readonly RatedEditionTeam[] {
  const performances = matches.flatMap(performancesOf);
  const nicknames = new Map(performances.map((p) => [p.playerId, p.nickname]));
  return editionTeams(performances).map(({ team, players }) => ({
    team,
    players: players
      .map((player) => ({ ...player, nickname: nicknames.get(player.playerId) ?? '' }))
      .map(withCard(cards)),
  }));
}

/** Les chiffres clés d'une édition : ses joueurs, ses parties, ses kills et la durée moyenne. */
export function editionTotals(matches: readonly EditionMatch[]): {
  readonly players: number;
  readonly games: number;
  readonly kills: number;
  readonly minutes: number;
} {
  const performances = matches.flatMap(performancesOf);
  const seconds = matches.reduce((total, { durationSeconds }) => total + durationSeconds, 0);
  return {
    players: new Set(performances.map(({ playerId }) => playerId)).size,
    games: matches.length,
    kills: performances.reduce((total, { kills }) => total + kills, 0),
    minutes: Math.round(seconds / 60 / Math.max(1, matches.length)),
  };
}

type EditionGame = EditionMatch & { readonly performances: readonly EditionPerformance[] };

/** Les exploits d'une édition (glossaire), chaque match avec ses joueurs. */
export const editionHighlights = (matches: readonly EditionMatch[]) =>
  highlights<EditionPerformance, EditionGame>(
    matches.map((match) => ({ ...match, performances: performancesOf(match) })),
  );

/** Le bilan de chaque équipe d'une soirée (glossaire). */
export const editionNightRecords = (matches: readonly EditionMatch[]) =>
  nightRecords(
    matches.map(({ teamA, teamB, winnerTeam, lines }) => ({
      teams: [teamA, teamB],
      winnerTeam,
      kills: [
        lines.reduce((total, { a }) => total + (a?.kills ?? 0), 0),
        lines.reduce((total, { b }) => total + (b?.kills ?? 0), 0),
      ],
    })),
  );

/** Le champion que la bannière montre : celui du MVP, sinon celui de la plus belle partie. */
export function bannerChampion({
  edition,
  matches,
}: Pick<EditionPageData, 'edition' | 'matches'>): string | null {
  const own = matches
    .flatMap(performancesOf)
    .filter(({ nickname }) => nickname === edition.eventMvp)
    .map(({ champion }) => champion);
  const [favorite] = [...Map.groupBy(own, (champion) => champion)].sort(
    ([, x], [, y]) => y.length - x.length,
  );
  return favorite?.[0] ?? editionHighlights(matches)[0]?.performance?.champion ?? null;
}

/** Le site d'une rediffusion, si ce lien en est une ; une page de chaîne n'en est pas une. */
export function replaySite(address: URL): 'Twitch' | 'YouTube' | null {
  const host = address.hostname.replace(/^(www|m)\./, '');
  if (host === 'twitch.tv' && address.pathname.startsWith('/videos/')) return 'Twitch';
  if (host === 'youtu.be') return 'YouTube';
  const isVideo = /^\/(watch|live|playlist)\b/.test(address.pathname);
  return host === 'youtube.com' && isVideo ? 'YouTube' : null;
}

type EditionSeries = SeriesRow<EditionMatch>;

/** Une case du tableau final : une série, ou les équipes que la ligue y a placées d'office. */
export type BracketCell =
  | { readonly kind: 'series'; readonly row: EditionSeries }
  | { readonly kind: 'seeds'; readonly seeds: readonly LeagueTableRow[] };

/** Les tours de chaque colonne du tableau final, de gauche à droite. */
const BRACKET: readonly (readonly Round[])[] = [
  ['winnerSemifinal', 'loserRound'],
  ['winnerFinal', 'loserFinal'],
  ['grandFinal'],
];

/**
 * Le tableau final, par colonne ; null s'il se résume à une finale. Sans demi-finale, les équipes
 * de la finale winner d'une ligue y sont entrées par leur rang.
 */
export function finalBracket(
  rows: readonly EditionSeries[],
  league: readonly LeagueTableRow[],
): readonly (readonly BracketCell[])[] | null {
  const isPlayed = (round: Round) => rows.some((row) => row.round === round);
  if (!BRACKET.slice(0, 2).flat().some(isPlayed)) return null;
  const columns = BRACKET.map((rounds) =>
    rounds.flatMap((round) =>
      rows
        .filter((row) => row.round === round)
        .map((row): BracketCell => ({ kind: 'series', row })),
    ),
  );
  const winnerFinal = rows.find((row) => row.round === 'winnerFinal');
  const seeds = league.filter((entry) =>
    winnerFinal?.score.teams.some((team) => isTeam(entry, team)),
  );
  const [first = [], ...others] = columns;
  const areSeeded = !isPlayed('winnerSemifinal') && seeds.length === 2;
  return [areSeeded ? [{ kind: 'seeds' as const, seeds }, ...first] : first, ...others].filter(
    (cells) => cells.length > 0,
  );
}

/** Ce nom, écrit dans un match, est-il celui de cette équipe du classement de ligue ? */
export const isTeam = ({ team, permanent }: LeagueTableRow, name: string): boolean =>
  [team, permanent?.tag, permanent?.name].some(
    (known) => known !== undefined && teamKey(known) === teamKey(name),
  );

/** Une ligne de « Toutes les séries » : une série, ou un match annulé ou perdu par forfait. */
export type HistoryLine =
  | { readonly kind: 'series'; readonly row: EditionSeries }
  | { readonly kind: 'ruled'; readonly match: ScheduledMatch };

/**
 * Tout ce qui s'est joué, le plus récent d'abord : la phase finale, puis chaque journée, de la
 * dernière à la première. `ruled` sont les matchs annulés ou perdus par forfait (ADR 0064), après
 * les séries de leur journée.
 */
export function latestFirst(
  rows: readonly EditionSeries[],
  ruled: readonly ScheduledMatch[],
): readonly HistoryLine[] {
  const latest = rows.toReversed();
  const byDay = latest.filter((row) => row.matchday !== null && row.round === null);
  const matchdays = new Set([...byDay, ...ruled].map(({ matchday }) => matchday ?? 0));
  const toLine = (row: EditionSeries): HistoryLine => ({ kind: 'series', row });
  return [
    ...latest.filter((row) => !byDay.includes(row)).map(toLine),
    ...[...matchdays]
      .sort((x, y) => y - x)
      .flatMap((matchday) => [
        ...byDay.filter((row) => row.matchday === matchday).map(toLine),
        ...ruled
          .filter((match) => match.matchday === matchday)
          .toSorted(compareScheduled)
          .map((match): HistoryLine => ({ kind: 'ruled', match })),
      ]),
  ];
}
