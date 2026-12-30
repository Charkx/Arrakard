import { compareNames } from '../identity/names.ts';
import { teamKey } from '../match/entry.ts';
import type { Matchup } from './final.ts';

/** Un match publié : son affiche, son vainqueur, et les kills de chaque équipe. */
export interface NightGame {
  readonly teams: Matchup;
  readonly winnerTeam: string;
  /** Dans l'ordre de `teams`. */
  readonly kills: readonly [number, number];
}

/** Le bilan d'une équipe d'un soir (glossaire). */
export interface NightRecord {
  readonly rank: number;
  readonly team: string;
  readonly wins: number;
  readonly losses: number;
  /** Ses kills, moins ceux de ses adversaires. */
  readonly killDifference: number;
}

/**
 * Le bilan des équipes d'une soirée : par victoires, puis moins de défaites, puis écart de kills.
 * Celles que rien ne sépare ont le même rang et se suivent par nom. Une ligue a son classement,
 * qui compte des séries (`leagueStandings`).
 */
export function nightRecords(games: readonly NightGame[]): NightRecord[] {
  const sides = games.flatMap(({ teams: [a, b], winnerTeam, kills: [killsA, killsB] }) => [
    { team: a, won: teamKey(a) === teamKey(winnerTeam), difference: killsA - killsB },
    { team: b, won: teamKey(b) === teamKey(winnerTeam), difference: killsB - killsA },
  ]);
  const records = [...Map.groupBy(sides, ({ team }) => teamKey(team)).values()]
    .map((played) => ({
      team: played[0]?.team.trim() ?? '',
      wins: played.filter(({ won }) => won).length,
      losses: played.filter(({ won }) => !won).length,
      killDifference: played.reduce((total, { difference }) => total + difference, 0),
    }))
    .sort((a, b) => compareRecords(a, b) || compareNames(a.team, b.team));
  return records.map((record) => ({
    rank: 1 + records.findIndex((other) => compareRecords(other, record) === 0),
    ...record,
  }));
}

type Compared = Omit<NightRecord, 'rank' | 'team'>;

const compareRecords = (a: Compared, b: Compared): number =>
  b.wins - a.wins || a.losses - b.losses || b.killDifference - a.killDifference;
