import type { MatchFact } from '../facts.ts';
import type { Matchup } from '../edition/final.ts';
import { compareNames } from '../identity/names.ts';
import { teamKey } from '../match/entry.ts';

/** Un match de ligue : son affiche, son vainqueur, et s'il appartient à la finale. */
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

  // Les victoires contre les équipes au même bilan : elles ne départagent qu'entre elles.
  const winsAmongTied = (line: TeamLine): number => {
    const tied = lines.filter((other) => compareRecords(line, other) === 0).map(({ key }) => key);
    return line.beaten.filter((key) => tied.includes(key)).length;
  };
  const compare = (a: TeamLine, b: TeamLine): number =>
    compareRecords(a, b) || winsAmongTied(b) - winsAmongTied(a);

  return lines
    .toSorted((a, b) => compare(a, b) || compareNames(a.team, b.team))
    .map((line) => ({
      rank: 1 + lines.filter((other) => compare(other, line) < 0).length,
      team: line.team,
      wins: line.beaten.length,
      losses: line.losses,
    }));
}

const compareRecords = (a: TeamLine, b: TeamLine): number =>
  b.beaten.length - a.beaten.length || a.losses - b.losses;
