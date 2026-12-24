import {
  championLineup,
  compareNames,
  editionStatus,
  editionTeams,
  leagueDivision,
  leagueStandings,
  teamKey,
  type BannerPattern,
  type EditionType,
  type LeagueStandingRow,
  type MatchResult,
  type Role,
  type ScoringRules,
} from '@arrakis/backend/domain';
import { permanentTeam, type TeamWithColor } from '../../shared/identity/team-colors.ts';
import { finalScore, type ScoredMatch } from '../../shared/final-score.ts';
import type { ShownCard } from '../../shared/player-cards/CardTile.tsx';
import type { MatchupRow } from '../../shared/matchup/rows.ts';

/** L'en-tête d'une édition (vue `edition_page_view`). */
export interface EditionHeader {
  readonly editionId: string;
  readonly name: string;
  readonly type: EditionType;
  /** Date ISO (AAAA-MM-JJ). */
  readonly date: string;
  readonly subtitle: string | null;
  readonly location: string | null;
  readonly description: string | null;
  /** Le motif choisi par l'admin, ou null : `bannerPatternOf` donne celui à afficher. */
  readonly bannerPattern: BannerPattern | null;
  /** Diffusée sur Twitch. */
  readonly streamed: boolean;
  /** Le nombre maximal d'inscrits, ou null. */
  readonly capacity: number | null;
  /** Sa saison est close : elle ne reçoit plus d'inscription. */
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
}

export type MatchPlayer = Pick<
  MatchPlayerRow,
  'playerId' | 'nickname' | 'champion' | 'result' | 'kills' | 'deaths' | 'assists'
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
  readonly participants: readonly { readonly playerId: string; readonly nickname: string }[];
  /** Le plus grand gain d'un joueur dans un récap de l'édition ; null si personne ne monte. */
  readonly topRiser: { readonly nickname: string; readonly gain: number } | null;
  /** Les cartes de la saison de l'édition ; vide si elle est hors saison, null si leur lecture échoue. */
  readonly cards: readonly SeasonCard[] | null;
  /** Les équipes de l'organisation, avec leur couleur ; vide si leur lecture échoue. */
  readonly teamColors: readonly TeamWithColor[];
}

/** Ce que la carte d'un joueur montre d'une saison (vue `leaderboard_view`). */
export interface SeasonCard extends ShownCard {
  readonly playerId: string;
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
        lines,
      };
    })
    .sort((x, y) => x.matchNumber - y.matchNumber);
}

function player(row: MatchPlayerRow): MatchPlayer {
  const { playerId, nickname, champion, result, kills, deaths, assists } = row;
  return { playerId, nickname, champion, result, kills, deaths, assists };
}

/** Une ligne de l'onglet Matchs : un match, ou toutes les manches de la finale. */
export type MatchRow = MatchupRow<EditionMatch>;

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

/** Une ligne du classement de ligue, et l'équipe permanente qu'elle nomme si on la connaît. */
export interface LeagueTableRow extends LeagueStandingRow {
  readonly permanent: TeamWithColor | undefined;
}

/** Le nom affiché : à égalité, les équipes se suivent par lui. */
const nameOf = ({ permanent, team }: LeagueTableRow): string => permanent?.name ?? team;

/**
 * Le classement de ligue d'une édition, au jour `today` ; vide si ce n'est pas une ligue.
 * Tant qu'elle n'est pas terminée, les équipes actuelles de sa division y sont toutes, à zéro
 * sans match. Terminée, elle ne montre que celles qui ont joué, s'il y en a : la division a pu
 * changer.
 */
export function leagueTable(
  { edition, matches, teamColors }: Pick<EditionPageData, 'edition' | 'matches' | 'teamColors'>,
  today: string,
): readonly LeagueTableRow[] {
  const division = leagueDivision(edition.type);
  if (division === null) return [];
  const isOver = editionStatus(edition, today) === 'completed' && matches.length > 0;
  const engaged = isOver
    ? []
    : teamColors.filter((team) => !team.archived && team.divisions.includes(division));
  // Le tag est unique : une équipe écrite par son nom et par son tag n'a qu'une ligne.
  const tagOf = (team: string) => permanentTeam(teamColors, team)?.tag ?? team;
  return leagueStandings(
    engaged.map(({ tag }) => tag),
    matches.map(({ teamA, teamB, winnerTeam, isFinal }) => ({
      teams: [tagOf(teamA), tagOf(teamB)],
      winnerTeam: tagOf(winnerTeam),
      isFinal,
    })),
  )
    .map((row) => ({ ...row, permanent: permanentTeam(teamColors, row.team) }))
    .sort((a, b) => a.rank - b.rank || compareNames(nameOf(a), nameOf(b)));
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

/** Les lignes d'une ligue, groupées par journée dans l'ordre ; null pour les matchs sans journée. */
export function byMatchday(
  rows: readonly MatchRow[],
): { readonly matchday: number | null; readonly rows: readonly MatchRow[] }[] {
  return [...Map.groupBy(rows, (row) => row.matchday)]
    .sort(([x], [y]) => (x ?? Infinity) - (y ?? Infinity))
    .map(([matchday, grouped]) => ({ matchday, rows: grouped }));
}
