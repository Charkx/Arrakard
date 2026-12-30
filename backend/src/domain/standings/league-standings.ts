import { compareNames } from '../identity/names.ts';
import { teamKey } from '../match/entry.ts';
import type { PlayedSeries } from '../series/series.ts';

/**
 * Ce que le classement lit d'une série de ligue (ADR 0074) : ses équipes, son vainqueur et son
 * tour. Un forfait (ADR 0064) en est un aussi : il compte comme une série, départage compris.
 */
export type LeagueResult = Pick<PlayedSeries, 'teams' | 'winner' | 'round'> &
  // Un forfait n'a pas de manche.
  Partial<Pick<PlayedSeries, 'wins'>>;

/** Une ligne du classement de ligue (glossaire). */
export interface LeagueStandingRow {
  readonly rank: number;
  readonly team: string;
  readonly wins: number;
  readonly losses: number;
  /** Ses manches gagnées, moins ses manches perdues, dans les séries comptées. Ne départage pas. */
  readonly gameDifference: number;
}

/** Une équipe et les clés de celles qu'elle a battues, une fois par victoire. */
interface TeamLine {
  readonly key: string;
  readonly team: string;
  readonly beaten: readonly string[];
  readonly losses: number;
  readonly gameDifference: number;
}

/**
 * Le classement de ligue, en séries : victoires, puis moins de défaites, puis victoires dans les
 * séries entre équipes encore à égalité. Celles que rien ne départage ont le même rang
 * et se suivent par nom. La phase finale n'y compte pas, ni une série sans vainqueur.
 *
 * `teams` sont les équipes engagées ; celles des séries s'y ajoutent.
 */
export function leagueStandings(
  teams: readonly string[],
  series: readonly LeagueResult[],
): readonly LeagueStandingRow[] {
  const regular = series.filter(({ round }) => round === null);
  const names = new Map<string, string>();
  for (const team of [...teams, ...regular.flatMap((one) => one.teams)]) {
    if (!names.has(teamKey(team))) names.set(teamKey(team), team);
  }
  const results = regular.flatMap(({ teams: [a, b], winner, wins: [winsA, winsB] = [0, 0] }) => {
    if (winner === null) return [];
    return winner === 0
      ? { winner: teamKey(a), loser: teamKey(b), lead: winsA - winsB }
      : { winner: teamKey(b), loser: teamKey(a), lead: winsB - winsA };
  });
  const lines = [...names].map(([key, team]): TeamLine => ({
    key,
    team,
    beaten: results.filter((result) => result.winner === key).map((result) => result.loser),
    losses: results.filter((result) => result.loser === key).length,
    gameDifference: results.reduce((total, { winner, loser, lead }) => {
      if (winner === key) return total + lead;
      return loser === key ? total - lead : total;
    }, 0),
  }));

  const groups = groupBy(lines, (line) => line.beaten.length)
    .flatMap((group) => groupBy(group, (line) => -line.losses))
    .flatMap(breakTie);
  return groups.flatMap((group, index) => {
    const rank = 1 + groups.slice(0, index).flat().length;
    return group
      .toSorted((a, b) => compareNames(a.team, b.team))
      .map(({ team, beaten, losses, gameDifference }) => ({
        rank,
        team,
        wins: beaten.length,
        losses,
        gameDifference,
      }));
  });
}

/**
 * Sépare des équipes à égalité par leurs victoires entre elles, et recommence tant qu'un
 * groupe plus petit reste à égalité : seules les séries de ce groupe comptent alors.
 */
function breakTie(tied: readonly TeamLine[]): readonly (readonly TeamLine[])[] {
  const keys = new Set(tied.map(({ key }) => key));
  const groups = groupBy(tied, (line) => line.beaten.filter((key) => keys.has(key)).length);
  return groups.length === 1 ? groups : groups.flatMap(breakTie);
}

/** Les groupes d'équipes de même score, le plus haut d'abord. */
const groupBy = (
  lines: readonly TeamLine[],
  scoreOf: (line: TeamLine) => number,
): readonly (readonly TeamLine[])[] =>
  [...Map.groupBy(lines, scoreOf)].sort(([a], [b]) => b - a).map(([, group]) => group);
