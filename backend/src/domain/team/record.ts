/** Une affiche jouée par une équipe. */
export interface TeamResult {
  readonly won: boolean;
  readonly isFinal: boolean;
  /** Dans la saison active ? */
  readonly inActiveSeason: boolean;
}

/** L'ancien compte d'une équipe, par affiche (`teamRecord`) ; le bilan est `TeamSeriesRecord`. */
export interface TeamRecord {
  readonly wins: number;
  readonly losses: number;
  readonly titles: number;
}

/**
 * L'ancien compte, que la page d'équipe affiche jusqu'à sa refonte (#291) : `teamSeriesRecord` le
 * remplacera alors, et cette fonction partira avec elle.
 *
 * Les victoires et les défaites de la saison active, par affiche : une finale en
 * trois manches compte une fois. Les titres d'équipe sont les finales gagnées, toutes
 * saisons confondues : un palmarès ne s'efface pas.
 */
export function teamRecord(results: readonly TeamResult[]): TeamRecord {
  const season = results.filter((result) => result.inActiveSeason);
  const wins = season.filter((result) => result.won).length;
  return {
    wins,
    losses: season.length - wins,
    titles: results.filter((result) => result.isFinal && result.won).length,
  };
}

/** La note moyenne d'une équipe : celle de ses titulaires notés, arrondie ; null sans aucun. */
export function averageRating(ratings: readonly number[]): number | null {
  if (ratings.length === 0) return null;
  return Math.round(ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length);
}
