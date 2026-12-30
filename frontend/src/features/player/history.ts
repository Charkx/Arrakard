import {
  computeTotals,
  isLeague,
  teamKey,
  teamsAreRosters,
  type BestOf,
  type EditionType,
  type MatchResult,
  type Round,
  type Tier,
  type Totals,
} from '@arrakis/backend/domain';
import type { ScoredMatch } from '../../shared/final-score.ts';
import { permanentTeam, type TeamWithColor } from '../../shared/identity/team-colors.ts';
import type { TenPlayers } from '../../shared/matchup/GameSides.tsx';
import { seriesRows, type SeriesRow } from '../../shared/matchup/series-rows.ts';

/** L'édition d'une partie. */
interface HistoryEdition {
  readonly editionId: string;
  readonly editionName: string;
  readonly editionType: EditionType;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
}

/** Ce que le joueur a fait dans un match (une ligne de la vue `player_matches_view`). */
export interface HistoryPerformance extends HistoryEdition {
  readonly matchId: string;
  /** Null hors saison. */
  readonly seasonId: string | null;
  readonly durationSeconds: number;
  readonly team: string;
  readonly champion: string;
  readonly result: MatchResult;
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
}

/** Un match d'une édition où il a joué : de quoi le ranger dans sa série. */
export interface EditionGame extends ScoredMatch {
  readonly matchId: string;
  readonly editionId: string;
  readonly matchday: number | null;
}

/** Une partie du joueur, et sa place dans la série. */
export interface HistoryGame extends HistoryPerformance {
  readonly number: number;
  /** Ses deux côtés, une équipe permanente sous son nom : « Les Phares », et non « PHA ». */
  readonly teamA: string;
  readonly teamB: string;
}

/** Une série vue par le joueur : son équipe d'abord. */
export interface HistorySeries extends HistoryEdition {
  /** Le premier match qu'il y a joué. */
  readonly id: string;
  readonly team: string;
  readonly opponent: string;
  /** Les manches gagnées par son équipe, puis par l'autre. */
  readonly score: readonly [number, number];
  /** Null pour une série inachevée. */
  readonly result: MatchResult | null;
  readonly round: Round | null;
  readonly matchday: number | null;
  /** Null si on ne connaît pas le format (`SeriesRow`). */
  readonly bestOf: BestOf | null;
  /** Un match simple : sa ligne s'ouvre tout de suite sur ses dix joueurs. */
  readonly isSingle: boolean;
  /** Seulement les manches qu'il a jouées. */
  readonly games: readonly HistoryGame[];
}

/** Une partie ouverte : ses dix joueurs, et leur palier de cette saison-là s'ils en ont un. */
export interface OpenedGame {
  readonly players: TenPlayers;
  readonly tiers: ReadonlyMap<string, Tier>;
}

/** Les séries d'un joueur, toutes saisons confondues, de la plus récente à la première. */
export function playerHistory(
  performances: readonly HistoryPerformance[],
  games: readonly EditionGame[],
  teams: readonly TeamWithColor[],
): HistorySeries[] {
  const own = new Map(performances.map((performance) => [performance.matchId, performance]));
  const gamesOf = Map.groupBy(games, (game) => game.editionId);
  return [...Map.groupBy(performances, (performance) => performance.editionId)]
    .map(([editionId, [first]]) => ({ editionId, first }))
    .sort(
      (a, b) =>
        (b.first?.editionDate ?? '').localeCompare(a.first?.editionDate ?? '') ||
        b.editionId.localeCompare(a.editionId),
    )
    .flatMap(({ editionId, first }) => {
      if (first === undefined) return [];
      const { editionType } = first;
      // Une équipe d'un soir peut porter le nom d'une équipe permanente (ADR 0068).
      const known = teamsAreRosters(editionType) ? teams : [];
      return seriesRows(editionType, gamesOf.get(editionId) ?? [], known)
        .toReversed()
        .flatMap((row) => seenBy(own, row, known) ?? []);
    });
}

/** Une série vue par celui dont voici les parties ; null s'il n'y a pas joué. */
function seenBy(
  own: ReadonlyMap<string, HistoryPerformance>,
  { score, round, matchday, bestOf, games: played }: SeriesRow<EditionGame>,
  teams: readonly TeamWithColor[],
): HistorySeries | null {
  const nameOf = (team: string) => permanentTeam(teams, team)?.name ?? team;
  const games = played.flatMap(({ matchId, teamA, teamB }, i) => {
    const performance = own.get(matchId);
    if (performance === undefined) return [];
    return [{ ...performance, number: i + 1, teamA: nameOf(teamA), teamB: nameOf(teamB) }];
  });
  const [first] = games;
  if (first === undefined) return null;
  const side = teamKey(nameOf(first.team)) === teamKey(nameOf(score.teams[0])) ? 0 : 1;
  const other = side === 0 ? 1 : 0;
  const { editionId, editionName, editionType, editionDate } = first;
  return {
    id: first.matchId,
    editionId,
    editionName,
    editionType,
    editionDate,
    team: nameOf(score.teams[side]),
    opponent: nameOf(score.teams[other]),
    score: [score.wins[side], score.wins[other]],
    result: score.winner === null ? null : score.winner === side ? 'win' : 'loss',
    round,
    matchday,
    bestOf,
    // Un ancien match de ligue est seul sans qu'on connaisse son format.
    isSingle: (bestOf ?? 1) === 1 && played.length === 1,
    games,
  };
}

/** Les dix joueurs d'une partie, chaque côté sous le nom que l'historique lui donne. */
export function nameSides(
  players: TenPlayers,
  { teamA, teamB }: Pick<HistoryGame, 'teamA' | 'teamB'>,
): TenPlayers {
  const hasAWon = teamKey(players.winnerTeam) === teamKey(players.teamA);
  return { ...players, teamA, teamB, winnerTeam: hasAWon ? teamA : teamB };
}

/** Les séries d'une saison. */
export const historyOf = (
  history: readonly HistorySeries[],
  seasonId: string,
): readonly HistorySeries[] => history.filter(({ games }) => games[0]?.seasonId === seasonId);

/** Les types du filtre, dans l'ordre de la page. Les deux divisions n'en font qu'un. */
export const HISTORY_TYPES = ['inhouse', 'league', 'tournament', 'lan'] as const;
export type HistoryType = (typeof HISTORY_TYPES)[number];

export interface HistoryFilter {
  /** Null : tous. */
  readonly type: HistoryType | null;
  readonly champion: string | null;
}

export const isOfType = ({ editionType }: HistorySeries, type: HistoryType): boolean =>
  type === 'league' ? isLeague(editionType) : editionType === type;

/** Les séries de ce type où il a joué ce champion au moins une fois. */
export const filterHistory = (
  history: readonly HistorySeries[],
  { type, champion }: HistoryFilter,
): readonly HistorySeries[] =>
  history.filter(
    (series) =>
      (type === null || isOfType(series, type)) &&
      (champion === null || series.games.some((game) => game.champion === champion)),
  );

/** Le bilan de ces séries ; avec un champion, celui de ses seules parties avec lui. */
export const recordOf = (history: readonly HistorySeries[], champion: string | null): Totals =>
  computeTotals(
    history
      .flatMap((series) => series.games)
      .filter((game) => champion === null || game.champion === champion),
  );
