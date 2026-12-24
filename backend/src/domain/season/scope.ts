/** Portée de saison (glossaire) : la note live ne compte que `active`. */
export type SeasonScope = 'active' | 'closed' | 'offSeason';

/**
 * Où se place un match, d'après la saison de son édition. Au plus une saison est
 * ouverte : toute autre saison que l'active est clôturée. Hors saison, l'édition
 * n'est rattachée à aucune saison : ce n'est pas la même chose.
 */
export function seasonScope(seasonId: string | null, activeSeasonId: string | null): SeasonScope {
  if (seasonId === null) return 'offSeason';
  return seasonId === activeSeasonId ? 'active' : 'closed';
}
