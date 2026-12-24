import { TIER_RANGES, tierOf, type Tier } from '../rating/tier.ts';
import { unlockedTitles, type Career, type CardTitle } from './titles.ts';

/** Les fonds de carte (glossaire). Sans choix, la carte garde celui de son palier. */
export const CARD_BACKGROUNDS = ['desert', 'spice_storm', 'void', 'champion', 'neon_city'] as const;

export type CardBackground = (typeof CARD_BACKGROUNDS)[number];

/** Le palier à partir duquel chaque option s'ouvre. */
export const CUSTOMIZATION_TIERS = { title: 'silver', background: 'elite' } as const;

/** Le titre et le fond d'une carte. */
export interface CardLook {
  readonly title: CardTitle | null;
  readonly background: CardBackground | null;
}

/** Le titre et le fond enregistrés. Ceux de la v1 peuvent ne plus exister. */
export interface StoredLook {
  readonly title: string | null;
  readonly background: string | null;
}

/** Ce palier ouvre-t-il cette option ? Sans note de saison (null), aucune. */
export function tierAllows(tier: Tier | null, option: keyof typeof CUSTOMIZATION_TIERS): boolean {
  const rank = (t: Tier) => TIER_RANGES.findIndex((range) => range.tier === t);
  return tier !== null && rank(tier) >= rank(CUSTOMIZATION_TIERS[option]);
}

/** Le palier de la carte d'un joueur dans la saison active ; null s'il n'y a pas de note. */
export const careerTier = ({ seasonRating }: Career): Tier | null =>
  seasonRating && tierOf(seasonRating.rating);

/** Les titres que le joueur peut choisir : débloqués, et permis par son palier. */
export const availableTitles = (career: Career): readonly CardTitle[] =>
  tierAllows(careerTier(career), 'title') ? unlockedTitles(career) : [];

/** Les fonds que le joueur peut choisir. */
export const availableBackgrounds = (career: Career): readonly CardBackground[] =>
  tierAllows(careerTier(career), 'background') ? CARD_BACKGROUNDS : [];

/**
 * La personnalisation affichée (glossaire) : des choix enregistrés, seulement ce
 * que le palier et le parcours permettent aujourd'hui (ADR 0055).
 */
export function shownCustomization(stored: StoredLook, career: Career): CardLook {
  return {
    title: availableTitles(career).find((title) => title === stored.title) ?? null,
    background: availableBackgrounds(career).find((b) => b === stored.background) ?? null,
  };
}
