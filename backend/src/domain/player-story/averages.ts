import { computeTotals, exactKda, toTenth, type ResultLine } from '../stats/stats.ts';

/** Ce qu'il faut d'une partie pour en faire la moyenne. */
export interface AveragedGame extends ResultLine {
  /** 0 s'il n'est pas connu : un joueur commence toujours avec de l'or. */
  readonly gold: number;
  /** 0 si elle n'est pas connue. */
  readonly durationSeconds: number;
}

/** Les moyennes par partie d'un joueur (glossaire), arrondies comme la page les montre. */
export interface PlayerAverages {
  readonly killsPerGame: number;
  readonly deathsPerGame: number;
  readonly assistsPerGame: number;
  readonly kda: number;
  readonly winrate: number;
  /** Sur les parties dont l'or et la durée sont connus ; null s'il n'y en a aucune. */
  readonly goldPerMinute: number | null;
  /** Sur les parties dont la durée est connue ; null s'il n'y en a aucune. */
  readonly minutesPerGame: number | null;
}

/** Ses moyennes sur ces parties ; null sans partie : ce n'est pas zéro. */
export function playerAverages(games: readonly AveragedGame[]): PlayerAverages | null {
  if (games.length === 0) return null;
  const totals = computeTotals(games);
  const timed = games.filter(({ durationSeconds }) => durationSeconds > 0);
  const paid = timed.filter(({ gold }) => gold > 0);
  return {
    killsPerGame: toTenth(totals.kills / totals.games),
    deathsPerGame: toTenth(totals.deaths / totals.games),
    assistsPerGame: toTenth(totals.assists / totals.games),
    kda: toTenth(exactKda(totals)),
    winrate: totals.winrate,
    goldPerMinute:
      paid.length === 0
        ? null
        : Math.round(paid.reduce((sum, { gold }) => sum + gold, 0) / minutesOf(paid)),
    minutesPerGame: timed.length === 0 ? null : Math.round(minutesOf(timed) / timed.length),
  };
}

const minutesOf = (games: readonly AveragedGame[]): number =>
  games.reduce((sum, { durationSeconds }) => sum + durationSeconds, 0) / 60;

/** Les moyennes que la page compare d'une saison à l'autre. */
type ComparedAverages = Pick<PlayerAverages, 'kda' | 'winrate'>;

/** L'écart entre deux saisons, d'après les valeurs affichées : l'œil retrouve le compte. */
export const averagesShift = (
  season: ComparedAverages,
  previous: ComparedAverages,
): ComparedAverages => ({
  kda: toTenth(season.kda - previous.kda),
  winrate: season.winrate - previous.winrate,
});
