import {
  championLineup,
  editionTeams,
  teamKey,
  type BannerPattern,
  type EditionType,
  type MatchResult,
  type Role,
  type ScoringRules,
  type SeriesFact,
} from '@arrakis/backend/domain';
import type { EditionStart } from '../../shared/edition-start.ts';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { finalScore, type ScoredMatch } from '../../shared/final-score.ts';
import type { ShownCard } from '../../shared/player-cards/CardTile.tsx';
import { compareScheduled, type ScheduledMatch } from '../../shared/scheduled-matches.ts';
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
  /** Le plus grand gain d'un joueur dans un récap de l'édition ; null si personne ne monte. */
  readonly topRiser: {
    /** Null dans les mêmes cas que celui du MVP. */
    readonly profileId: string | null;
    readonly nickname: string;
    readonly gain: number;
  } | null;
  /** La publication du dernier récap de l'édition dont il reste un match ; null sans récap. */
  readonly lastRecapId: string | null;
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

/** Le résultat de la finale, vainqueur d'abord : « Demacia 2–1 Targon ». Null sans finale. */
export function finalOf(matches: readonly ScoredMatch[]): string | null {
  const final = finalScore(matches);
  if (final === null) return null;
  return `${final.winner} ${String(final.wins)}–${String(final.losses)} ${final.loser}`;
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

/** Les joueurs d'un match, chacun avec son équipe et son rôle. */
const performancesOf = ({ lines, teamA, teamB }: EditionMatch) =>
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

/** Combien d'équipes et de joueurs différents ont joué ces matchs. */
export function attendance(matches: readonly EditionMatch[]): {
  readonly teams: number;
  readonly players: number;
} {
  const players = matches.flatMap((match) => match.lines.flatMap(({ a, b }) => [a, b]));
  return {
    teams: new Set(matches.flatMap(({ teamA, teamB }) => [teamA, teamB].map(teamKey))).size,
    players: new Set(players.flatMap((player) => player?.playerId ?? [])).size,
  };
}

/**
 * Les lignes d'une ligue, groupées par journée dans l'ordre, puis celles sans journée (null), et
 * la phase finale à la fin (`finals`).
 * `ruled` sont ses matchs annulés ou perdus par forfait (ADR 0064) : ils suivent, dans leur journée.
 */
export function byMatchday(
  rows: readonly SeriesRow<EditionMatch>[],
  ruled: readonly ScheduledMatch[] = [],
): {
  readonly matchday: number | 'finals' | null;
  readonly rows: readonly SeriesRow<EditionMatch>[];
  readonly ruled: readonly ScheduledMatch[];
}[] {
  const league = rows.filter((row) => row.round === null);
  const finals = rows.filter((row) => row.round !== null);
  const matchdays = new Set([...league, ...ruled].map(({ matchday }) => matchday));
  const days = [...matchdays]
    .sort((x, y) => (x ?? Infinity) - (y ?? Infinity))
    .map((matchday) => ({
      matchday,
      rows: league.filter((row) => row.matchday === matchday),
      ruled: ruled.filter((match) => match.matchday === matchday).toSorted(compareScheduled),
    }));
  return finals.length === 0
    ? days
    : [...days, { matchday: 'finals' as const, rows: finals, ruled: [] }];
}

/** Les matchs à venir, groupés par journée dans l'ordre ; dans une journée, par heure. */
export const scheduledByMatchday = (
  matches: readonly ScheduledMatch[],
): { readonly matchday: number; readonly matches: readonly ScheduledMatch[] }[] =>
  [...Map.groupBy(matches.toSorted(compareScheduled), (match) => match.matchday)]
    .sort(([x], [y]) => x - y)
    .map(([matchday, grouped]) => ({ matchday, matches: grouped }));
