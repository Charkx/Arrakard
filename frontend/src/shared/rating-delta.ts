/** L'évolution (glossaire) : les points de la dernière édition de la saison ; 0 sans note d'avant. */
export function ratingDelta({
  rating,
  previousRating,
}: {
  readonly rating: number;
  readonly previousRating?: number | null;
}): number {
  return previousRating === undefined || previousRating === null ? 0 : rating - previousRating;
}
