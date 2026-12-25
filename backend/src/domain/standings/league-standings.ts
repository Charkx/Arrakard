import type { MatchFact } from '../facts.ts';
import type { Matchup } from '../edition/final.ts';
import { compareNames } from '../identity/names.ts';
import { teamKey } from '../match/entry.ts';

/**
 * Un match de ligue : son affiche, son vainqueur, et s'il appartient à la finale. Un match perdu
 * par forfait (ADR 0064) en est un aussi : il compte comme les autres, départage compris.
 */
export interface LeagueMatch extends Pick<MatchFact, 'winnerTeam'> {
  readonly teams: Matchup;
  readonly isFinal: boolean;
}

/** Une ligne du classement de ligue (glossaire). */
export interface LeagueStandingRow {
  readonly rank: number;
  readonly team: string;
  readonly wins: number;
  readonly losses: number;
}

/** Une équipe et les clés de celles qu'elle a battues, une fois par victoire. */
interface TeamLine {
  readonly key: string;
  readonly team: string;
  readonly beaten: readonly string[];
  readonly losses: number;
}

/**
 * Le classement de ligue : victoires, puis moins de défaites, puis victoires dans les
 * matchs entre équipes encore à égalité. Celles que rien ne départage ont le même rang
 * et se suivent par nom. La finale n'y compte pas : elle donne le vainqueur.
 *
 * `teams` sont les équipes engagées ; celles des matchs s'y ajoutent.
 */
export function leagueStandings(
  teams: readonly string[],
  matches: readonly LeagueMatch[],
): readonly LeagueStandingRow[] {
  const regular = matches.filter((match) => !match.isFinal);
  const names = new Map<string, string>();
  for (const team of [...teams, ...regular.flatMap((match) => match.teams)]) {
    if (!names.has(teamKey(team))) names.set(teamKey(team), team);
  }
  const results = regular.map((match) => {
    const [a, b] = [teamKey(match.teams[0]), teamKey(match.teams[1])];
    return teamKey(match.winnerTeam) === a ? { winner: a, loser: b } : { winner: b, loser: a };
  });
  const lines = [...names].map(([key, team]): TeamLine => ({
    key,
    team,
    beaten: results.filter((result) => result.winner === key).map((result) => result.loser),
    losses: results.filter((result) => result.loser === key).length,
  }));

  const groups = groupBy(lines, (line) => line.beaten.length)
    .flatMap((group) => groupBy(group, (line) => -line.losses))
    .flatMap(breakTie);
  return groups.flatMap((group, index) => {
    const rank = 1 + groups.slice(0, index).flat().length;
    return group
      .toSorted((a, b) => compareNames(a.team, b.team))
      .map(({ team, beaten, losses }) => ({ rank, team, wins: beaten.length, losses }));
  });
}

/**
 * Sépare des équipes à égalité par leurs victoires entre elles, et recommence tant qu'un
 * groupe plus petit reste à égalité : seuls les matchs de ce groupe comptent alors.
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
