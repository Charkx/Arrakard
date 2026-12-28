import type { RatingBreakdown } from './breakdown.ts';
import { RATING_FLOOR, TIER_RANGES, tierOf, type Tier } from './tier.ts';

/** Palier suivant (glossaire) : le palier au-dessus, et le chemin qui y mène. */
export interface NextTier {
  readonly tier: Tier;
  /** Comptés depuis la note calculée, avant son plancher de 60. */
  readonly pointsMissing: number;
  /** La part du chemin déjà faite dans son palier, de 0 à 1 exclu. Le Bronze part du plancher. */
  readonly progress: number;
  /** La note calculée, si le plancher la retient ; `null` sinon. */
  readonly flooredFrom: number | null;
}

/**
 * Le palier suivant d'un joueur, d'après l'explication de sa note ; `null` pour
 * un joueur Élite. Se calcule à l'affichage et ne s'enregistre pas.
 */
export function nextTierOf({ steps }: RatingBreakdown): NextTier | null {
  const calculated = steps?.ratingBeforeFloor ?? RATING_FLOOR;
  const range = TIER_RANGES.find(({ tier }) => tier === tierOf(calculated));
  const threshold = range?.below ?? null;
  if (threshold === null) return null;

  const start = range?.from ?? RATING_FLOOR;
  return {
    tier: tierOf(threshold),
    pointsMissing: threshold - calculated,
    progress: Math.max(calculated - start, 0) / (threshold - start),
    flooredFrom: calculated < RATING_FLOOR ? calculated : null,
  };
}
