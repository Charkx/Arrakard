/** Palier de carte (glossaire). */
export type Tier = 'bronze' | 'silver' | 'gold' | 'elite';

/** Aucune note ne descend sous ce plancher : c'est là que commence le Bronze. */
export const RATING_FLOOR = 60;

/** Notes à partir desquelles on change de palier, de la plus haute à la plus basse. */
const THRESHOLDS = [
  { from: 90, tier: 'elite' },
  { from: 80, tier: 'gold' },
  { from: 70, tier: 'silver' },
] as const;

/** Les notes que couvre un palier. `null` : pas de borne de ce côté. */
export interface TierRange {
  readonly tier: Tier;
  /** La plus basse note du palier. */
  readonly from: number | null;
  /** La note à partir de laquelle commence le palier suivant. */
  readonly below: number | null;
}

/** Les paliers, du plus bas au plus haut, avec leurs bornes tirées des seuils. */
export const TIER_RANGES: readonly TierRange[] = [
  ...THRESHOLDS.map(({ tier, from }, i) => ({
    tier,
    from,
    below: THRESHOLDS[i - 1]?.from ?? null,
  })),
  { tier: 'bronze' as const, from: null, below: THRESHOLDS.at(-1)?.from ?? null },
].reverse();

/** Le premier palier est-il plus haut que le second ? */
export function isHigherTier(tier: Tier, other: Tier): boolean {
  const rank = (t: Tier) => TIER_RANGES.findIndex((range) => range.tier === t);
  return rank(tier) > rank(other);
}

/** Palier d'une note : Élite ≥ 90 · Or ≥ 80 · Argent ≥ 70 · Bronze sinon. */
export function tierOf(rating: number): Tier {
  return THRESHOLDS.find((t) => rating >= t.from)?.tier ?? 'bronze';
}
