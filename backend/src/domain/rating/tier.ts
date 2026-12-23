/** Palier de carte (glossaire). */
export type Tier = 'bronze' | 'silver' | 'gold' | 'elite';

/** Le palier au-dessus d'une note, et les points qui manquent pour l'atteindre. */
export interface NextTier {
  readonly tier: Tier;
  readonly pointsMissing: number;
}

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

/** Palier d'une note : Élite ≥ 90 · Or ≥ 80 · Argent ≥ 70 · Bronze sinon. */
export function tierOf(rating: number): Tier {
  return THRESHOLDS.find((t) => rating >= t.from)?.tier ?? 'bronze';
}

/** Le palier juste au-dessus d'une note ; `null` pour une note Élite. */
export function nextTierOf(rating: number): NextTier | null {
  const next = THRESHOLDS.findLast((t) => rating < t.from);
  return next ? { tier: next.tier, pointsMissing: next.from - rating } : null;
}
