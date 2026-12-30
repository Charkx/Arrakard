/** La note moyenne d'une équipe : celle de ses titulaires notés, arrondie ; null sans aucun. */
export function averageRating(ratings: readonly number[]): number | null {
  if (ratings.length === 0) return null;
  return Math.round(ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length);
}
