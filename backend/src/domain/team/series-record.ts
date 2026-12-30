import { editionWinner } from '../edition/final.ts';
import { compareNames } from '../identity/names.ts';
import { teamKey } from '../match/entry.ts';
import { compareStrings } from '../projection/played.ts';
import type { LeagueStandingRow } from '../standings/league-standings.ts';
import { permanentTeam, type NamedPermanentTeam } from './permanent.ts';
import type { TeamSeries } from './series.ts';

/** Le bilan d'une équipe en séries (glossaire). */
export interface TeamSeriesRecord {
  readonly wins: number;
  readonly losses: number;
  readonly titles: number;
}

/** Le bilan d'une équipe d'après ses séries, toutes saisons confondues. */
export function teamSeriesRecord(series: readonly TeamSeries[]): TeamSeriesRecord {
  const editions = [...Map.groupBy(series, ({ editionId }) => editionId).values()];
  return {
    ...winsAndLosses(series),
    titles: editions.filter(isWon).length,
  };
}

/** L'équipe des séries de cette édition l'a-t-elle gagnée ? Une édition n'a qu'un vainqueur. */
function isWon(edition: readonly TeamSeries[]): boolean {
  const winner = editionWinner(edition.flatMap(({ games }) => games));
  return winner !== null && winner === edition[0]?.teams[0];
}

/** Les séries d'une équipe contre une autre. */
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

/** Une ligue, son classement (`leagueStandings`), forfaits compris, et son vainqueur (`editionWinner`). */
export interface RankedLeague {
  readonly editionId: string;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
  readonly standings: readonly LeagueStandingRow[];
  readonly winner: string | null;
}

/** Une ligue jouée par une équipe, dans sa phase de ligue. */
export interface LeagueRecord extends Pick<LeagueStandingRow, 'wins' | 'losses'> {
  readonly editionId: string;
  /** Null tant qu'elle n'a ni gagné ni perdu de série : son rang ne dirait rien. */
  readonly rank: number | null;
  /** Elle a gagné la finale. */
  readonly isWon: boolean;
}

/** Les ligues d'une équipe (« Saison après saison »), de la plus récente à la première. */
export function leagueRecords(
  team: NamedPermanentTeam,
  leagues: readonly RankedLeague[],
  teams: readonly NamedPermanentTeam[],
): LeagueRecord[] {
  const isTeam = (text: string) => permanentTeam(teams, text)?.tag === team.tag;
  const latestFirst = leagues.toSorted(
    (a, b) =>
      compareStrings(b.editionDate, a.editionDate) || compareStrings(b.editionId, a.editionId),
  );
  return latestFirst.flatMap(({ editionId, standings, winner }) => {
    const row = standings.find((line) => isTeam(line.team));
    if (row === undefined) return [];
    const { rank, wins, losses } = row;
    const hasPlayed = wins + losses > 0;
    return [
      {
        editionId,
        rank: hasPlayed ? rank : null,
        wins,
        losses,
        isWon: winner !== null && isTeam(winner),
      },
    ];
  });
}
