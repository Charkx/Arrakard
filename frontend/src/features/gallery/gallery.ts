import {
  normalizeAlias,
  rankLeaderboard,
  TIER_RANGES,
  type LeaderboardPlayer,
  type Role,
  type Tier,
} from '@arrakis/backend/domain';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';

/** Un joueur de la galerie : sa note de saison, son palier et ses graphies connues. */
export interface GalleryPlayer extends LeaderboardPlayer {
  readonly teamTag: string | null;
  readonly tier: Tier;
  readonly aliases: readonly string[];
}

export interface GalleryData {
  /** Nom de la saison en cours ; null s'il n'y en a pas. */
  readonly seasonName: string | null;
  readonly players: readonly GalleryPlayer[];
  /** Les équipes permanentes ; aucune si leur lecture a échoué. */
  readonly teamColors: readonly TeamWithColor[];
}

export const GALLERY_SORTS = ['rating', 'nickname'] as const;
export type GallerySort = (typeof GALLERY_SORTS)[number];

export interface GalleryOptions {
  readonly search?: string;
  readonly role?: Role | undefined;
  readonly tier?: Tier | undefined;
  readonly sort?: GallerySort;
}

/** Les cartes d'un palier. */
export interface GalleryGroup {
  readonly tier: Tier;
  readonly players: readonly GalleryPlayer[];
}

/** Les paliers, du plus haut au plus bas : l'ordre de la galerie. */
export const GALLERY_TIERS: readonly Tier[] = TIER_RANGES.map(({ tier }) => tier).reverse();

const byNickname = new Intl.Collator('fr', { sensitivity: 'base' });

/** Les cartes à montrer, groupées par palier. */
export function galleryGroups(
  players: readonly GalleryPlayer[],
  { search = '', role, tier, sort = 'rating' }: GalleryOptions = {},
): readonly GalleryGroup[] {
  const wanted = normalizeAlias(search);
  const found = players.filter(({ nickname, aliases }) =>
    [nickname, ...aliases].some((name) => normalizeAlias(name).includes(wanted)),
  );
  const byId = new Map(found.map((player) => [player.playerId, player]));
  const cards = rankLeaderboard(found, {
    minGames: 0,
    ...(role !== undefined && { role }),
  }).flatMap(({ playerId }) => byId.get(playerId) ?? []);
  if (sort === 'nickname') cards.sort((a, b) => byNickname.compare(a.nickname, b.nickname));

  return GALLERY_TIERS.filter((shown) => tier === undefined || shown === tier)
    .map((shown) => ({
      tier: shown,
      players: cards.filter((player) => player.tier === shown),
    }))
    .filter((group) => group.players.length > 0);
}
