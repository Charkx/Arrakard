import { editionWinner } from '../edition/final.ts';
import { compareLatestEditionFirst } from '../edition/order.ts';
import { compareNames } from '../identity/names.ts';
import { teamKey } from '../match/entry.ts';

import type { LeagueStandingRow } from '../standings/league-standings.ts';
import { permanentTeam, type NamedPermanentTeam } from './permanent.ts';
import type { TeamGame, TeamSeries } from './series.ts';

/** Le bilan d'une équipe en séries (glossaire). */
export interface TeamSeriesRecord {
  readonly wins: number;
  readonly losses: number;
  readonly titles: number;
}

/** Le bilan d'une équipe d'après ses séries, toutes saisons confondues. */
export function teamSeriesRecord(series: readonly TeamSeries[]): TeamSeriesRecord {
  return { ...winsAndLosses(series), titles: teamTitles(series).length };
}

/** Les titres d'une équipe (glossaire) : les éditions gagnées, dans l'ordre de ses séries. */
export const teamTitles = (series: readonly TeamSeries[]): string[] =>
  [...Map.groupBy(series, ({ editionId }) => editionId)]
    .filter(([, edition]) => isWon(edition))
    .map(([editionId]) => editionId);

/** L'équipe des séries de cette édition l'a-t-elle gagnée ? Une édition n'a qu'un vainqueur. */
function isWon(edition: readonly TeamSeries[]): boolean {
  const winner = editionWinner(edition.flatMap(({ games }) => games));
  return winner !== null && winner === edition[0]?.teams[0];
}

/** Une ligne de « Face aux autres » (glossaire). */
export interface OpponentRecord {
  /** Le tag de l'autre équipe, ou le nom que ses matchs écrivent si elle n'est pas permanente. */
  readonly opponent: string;
  readonly wins: number;
  readonly losses: number;
}

/** Le bilan d'une équipe contre chacune des autres, la plus affrontée d'abord. */
export function opponentRecords(series: readonly TeamSeries[]): OpponentRecord[] {
  return [...Map.groupBy(series, ({ teams }) => teamKey(teams[1])).values()]
    .map((played) => ({ opponent: played[0]?.teams[1] ?? '', ...winsAndLosses(played) }))
    .filter((record) => decidedCount(record) > 0)
    .sort((a, b) => decidedCount(b) - decidedCount(a) || compareNames(a.opponent, b.opponent));
}

const decidedCount = ({ wins, losses }: OpponentRecord): number => wins + losses;

/** Une série inachevée n'est ni une victoire ni une défaite (ADR 0074). */
const winsAndLosses = (series: readonly TeamSeries[]) => ({
  wins: series.filter(({ winner }) => winner === 0).length,
  losses: series.filter(({ winner }) => winner === 1).length,
});

/** Une ligue, son classement (`leagueStandings`), forfaits compris, et ses matchs publiés. */
export interface RankedLeague {
  readonly editionId: string;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
  readonly standings: readonly LeagueStandingRow[];
  readonly games: readonly TeamGame[];
}

/** Un bilan de ligue (glossaire). */
export interface LeagueRecord extends Pick<LeagueStandingRow, 'wins' | 'losses'> {
  readonly editionId: string;
  /** Null tant qu'elle n'a ni gagné ni perdu de série de la phase de ligue : son rang ne dirait rien. */
  readonly rank: number | null;
  /** Elle a gagné la finale. */
  readonly isWon: boolean;
}

/** Les bilans de ligue d'une équipe, de la plus récente à la première. */
export function leagueRecords(
  team: NamedPermanentTeam,
  leagues: readonly RankedLeague[],
  teams: readonly NamedPermanentTeam[],
): LeagueRecord[] {
  const isTeam = (text: string) => permanentTeam(teams, text)?.tag === team.tag;
  return leagues.toSorted(compareLatestEditionFirst).flatMap(({ editionId, standings, games }) => {
    const winner = editionWinner(games);
    const row = standings.find((line) => isTeam(line.team));
    // Sa finale seule ne la met pas au classement, qui ne compte que la phase de ligue.
    const hasPlayed = games.some(({ teams: matchup }) => matchup.some(isTeam));
    if (row === undefined && !hasPlayed) return [];
    const { rank, wins, losses } = row ?? { rank: null, wins: 0, losses: 0 };
    return [
      {
        editionId,
        rank: wins + losses > 0 ? rank : null,
        wins,
        losses,
        isWon: winner !== null && isTeam(winner),
      },
    ];
  });
}
