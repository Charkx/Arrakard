import type { EditionType } from '../facts.ts';

/** Les motifs de bannière d'une édition : une liste fermée (glossaire). */
export const BANNER_PATTERNS = [
  'dunes',
  'waves',
  'storm',
  'moon',
  'snow',
  'city',
  'hexagons',
  'ice',
] as const;

export type BannerPattern = (typeof BANNER_PATTERNS)[number];

const DEFAULT_PATTERN: Record<EditionType, BannerPattern> = {
  league_div1: 'hexagons',
  league_div2: 'hexagons',
  inhouse: 'dunes',
  tournament: 'storm',
  lan: 'city',
  external_lan: 'city',
  external_event: 'moon',
};

/** Le motif d'une édition de ce type dont l'admin n'a pas choisi le motif. */
export function defaultBannerPattern(type: EditionType): BannerPattern {
  return DEFAULT_PATTERN[type];
}

/**
 * Le motif de bannière à afficher : celui que l'admin a choisi, sinon celui
 * de son type. Le motif déduit ne s'enregistre pas : il se recalcule.
 */
export function bannerPatternOf(edition: {
  readonly type: EditionType;
  readonly bannerPattern: BannerPattern | null;
}): BannerPattern {
  return edition.bannerPattern ?? defaultBannerPattern(edition.type);
}
