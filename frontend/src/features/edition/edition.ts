import {
  matchupScore,
  teamKey,
  type BannerPattern,
  type EditionType,
  type MatchResult,
  type MatchupScore,
  type Role,
} from '@arrakis/backend/domain';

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
export interface MatchRow {
  readonly score: MatchupScore;
  readonly isFinal: boolean;
  /** Celle du match, ou de la dernière manche. */
  readonly matchday: number | null;
  readonly games: readonly EditionMatch[];
}

/**
 * Une ligne par match, dans l'ordre reçu. Les manches de la finale n'en font
 * qu'une, à la place de la dernière ; des manches qui n'opposent pas les mêmes
 * équipes (données d'avant l'ADR 0047) restent séparées.
 */
export function toRows(matches: readonly EditionMatch[]): MatchRow[] {
  const finalGames = matches.filter((match) => match.isFinal);
  const final = toRow(finalGames);
  return matches.flatMap((match) => {
    if (!match.isFinal || final === null) return toRow([match]) ?? [];
    return match === finalGames.at(-1) ? final : [];
  });
}

function toRow(games: readonly EditionMatch[]): MatchRow | null {
  const score = scoreOf(games);
  const last = games.at(-1);
  if (score === null || last === undefined) return null;
  return { score, isFinal: last.isFinal, matchday: last.matchday, games };
}

type ScoredMatch = Pick<EditionMatch, 'matchNumber' | 'isFinal' | 'winnerTeam' | 'teamA' | 'teamB'>;

const scoreOf = (games: readonly ScoredMatch[]): MatchupScore | null =>
  matchupScore(
    games.map(({ matchNumber, winnerTeam, teamA, teamB }) => ({
      matchNumber,
      winnerTeam,
      teams: [teamA, teamB],
    })),
  );

/** Le résultat de la finale, vainqueur d'abord : « Demacia 2–1 Targon ». Null sans finale. */
export function finalOf(matches: readonly ScoredMatch[]): string | null {
  const score = scoreOf(matches.filter((match) => match.isFinal));
  if (score === null) return null;
  const { teams, wins, winner } = score;
  const loser = winner === 0 ? 1 : 0;
  return `${teams[winner]} ${String(wins[winner])}–${String(wins[loser])} ${teams[loser]}`;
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
