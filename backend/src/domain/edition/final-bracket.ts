import { teamKey } from '../match/entry.ts';
import type { Round } from '../series/series.ts';
import type { MatchupScore } from './final.ts';

/** Une série du tableau : son tour, et ses deux équipes. */
interface BracketSeries {
  readonly round: Round | null;
  readonly score: Pick<MatchupScore, 'teams'>;
}

/** Une équipe du classement de ligue, telle qu'un match l'écrit, et l'équipe permanente qu'elle nomme. */
interface LeagueTeam {
  readonly team: string;
  readonly permanent: { readonly tag: string; readonly name: string } | undefined;
}

/** Une case du tableau final : une série, ou les équipes que la ligue y a placées d'office. */
export type BracketCell<S, T> =
  | { readonly kind: 'series'; readonly row: S }
  | { readonly kind: 'seeds'; readonly seeds: readonly T[] };

/** Les tours de chaque colonne, de gauche à droite. */
const COLUMNS: readonly (readonly Round[])[] = [
  ['winnerSemifinal', 'loserRound'],
  ['winnerFinal', 'loserFinal'],
  ['grandFinal'],
];

/**
 * Le tableau final (glossaire), par colonne ; null s'il se résume à une finale. Sans demi-finale,
 * les équipes de la finale winner d'une ligue y sont entrées par leur rang. `league` est vide hors
 * d'une ligue.
 */
export function finalBracket<S extends BracketSeries, T extends LeagueTeam>(
  series: readonly S[],
  league: readonly T[],
): readonly (readonly BracketCell<S, T>[])[] | null {
  const isPlayed = (round: Round) => series.some((row) => row.round === round);
  if (!COLUMNS.slice(0, 2).flat().some(isPlayed)) return null;
  const columns = COLUMNS.map((rounds) =>
    rounds.flatMap((round) =>
      series
        .filter((row) => row.round === round)
        .map((row): BracketCell<S, T> => ({ kind: 'series', row })),
    ),
  );
  const winnerFinal = series.find((row) => row.round === 'winnerFinal');
  const seeds = league.filter((entry) =>
    winnerFinal?.score.teams.some((team) => isLeagueTeam(entry, team)),
  );
  const [first = [], ...others] = columns;
  const areSeeded = !isPlayed('winnerSemifinal') && seeds.length === 2;
  return [areSeeded ? [{ kind: 'seeds' as const, seeds }, ...first] : first, ...others].filter(
    (cells) => cells.length > 0,
  );
}

/** Ce nom, écrit dans un match, est-il celui de cette équipe du classement de ligue ? */
export const isLeagueTeam = ({ team, permanent }: LeagueTeam, name: string): boolean =>
  [team, permanent?.tag, permanent?.name].some(
    (known) => known !== undefined && teamKey(known) === teamKey(name),
  );
