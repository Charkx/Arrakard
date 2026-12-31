import type { RatingBreakdown } from './breakdown.ts';
import { RATING_FLOOR, TIER_RANGES, tierOf, type Tier } from './tier.ts';

/** Palier suivant (glossaire) : le palier au-dessus, et les points qui y mènent. */
export interface NextTier {
  readonly tier: Tier;
  /** Comptés depuis la note calculée, avant son plancher de 60. */
  readonly pointsMissing: number;
  /** La note calculée, si le plancher la retient ; `null` sinon. */
  readonly flooredFrom: number | null;
}

/**
 * Le palier suivant d'un joueur, d'après l'explication de sa note ; `null` pour
 * un joueur Élite. Se calcule à l'affichage et ne s'enregistre pas.
 */
export function nextTierOf({ steps }: RatingBreakdown): NextTier | null {
  const calculated = steps?.ratingBeforeFloor ?? RATING_FLOOR;
  const threshold = TIER_RANGES.find(({ tier }) => tier === tierOf(calculated))?.below ?? null;
  if (threshold === null) return null;

  return {
    tier: tierOf(threshold),
    pointsMissing: threshold - calculated,
    flooredFrom: calculated < RATING_FLOOR ? calculated : null,
  };
}
