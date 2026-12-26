import { isHigherTier, TIER_RANGES, type Tier } from '@arrakis/backend/domain';
import { useEffect, useState } from 'react';
import type { PlayerProfile } from './player.ts';

/** Le dernier palier vu par un joueur sur sa propre page, et sa note ce jour-là. */
export interface SeenTier {
  readonly tier: Tier;
  readonly rating: number;
}

/** Une montée de palier à fêter (glossaire). */
export interface TierRise {
  readonly from: SeenTier;
  /** La carte s'affiche encore dans l'ancien palier. */
  readonly showsOldCard: boolean;
  /** Le nouveau palier monte sur la carte ; sinon, on attend de savoir à qui est la page. */
  readonly isPlaying: boolean;
  readonly isAnnounced: boolean;
}

/** À qui est la page ouverte ; `unknown` tant que le compte se lit. */
export type Ownership = 'mine' | 'notMine' | 'unknown';

/** L'animation (0,5 s d'attente et 1,1 s, dans `profile.css`), et un peu de marge. */
const ANIMATION_MS = 1700;
/** Un lecteur d'écran n'annonce que ce qui arrive dans une zone qu'il connaît déjà. */
const ANNOUNCEMENT_MS = 100;

/**
 * La montée de palier à fêter sur cette page, ou null. Le nouveau palier est retenu dès le
 * début, et non à la fin : une page fermée ou rechargée pendant l'animation ne la rejoue pas.
 */
export function useTierRise(profile: PlayerProfile, ownership: Ownership) {
  const { playerId, seasonId, season } = profile;
  const tier = season?.tier;
  const rating = season?.rating;
  // Lu une seule fois, avant d'être remplacé : le mode strict relance les effets, pas l'état.
  const [from] = useState(() => tierRisenFrom(profile));
  const [isAnimated] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [isAnnounced, setIsAnnounced] = useState(false);
  const [isClosed, setIsClosed] = useState(false);

  const isMine = ownership === 'mine';
  useEffect(() => {
    if (!isMine || seasonId === null || tier === undefined || rating === undefined) return;
    remember(playerId, { seasonId, tier, rating });
  }, [isMine, playerId, seasonId, tier, rating]);

  const isPlaying = isMine && from !== null;
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setTimeout(
      () => {
        setIsAnnounced(true);
      },
      isAnimated ? ANIMATION_MS : ANNOUNCEMENT_MS,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [isPlaying, isAnimated]);

  const rise: TierRise | null =
    from === null || isClosed || ownership === 'notMine'
      ? null
      : { from, showsOldCard: isAnimated && !isAnnounced, isPlaying, isAnnounced };
  return {
    rise,
    isClosed,
    close: () => {
      setIsClosed(true);
    },
  };
}

/** Le palier vu à la dernière visite, si celui d'aujourd'hui est plus haut dans la même saison. */
function tierRisenFrom({ playerId, seasonId, season }: PlayerProfile): SeenTier | null {
  const seen = readSeen(playerId);
  if (seen === null || season === null || seen.seasonId !== seasonId) return null;
  return isHigherTier(season.tier, seen.tier) ? seen : null;
}

type Memory = SeenTier & { readonly seasonId: string };

const storageKey = (playerId: string) => `arrakis_seen_tier:${playerId}`;

/** Ce que le navigateur a retenu ; null s'il ne garde rien, ou rien de lisible. */
function readSeen(playerId: string): Memory | null {
  try {
    const kept = JSON.parse(
      localStorage.getItem(storageKey(playerId)) ?? 'null',
    ) as Partial<Memory> | null;
    const tier = TIER_RANGES.find((range) => range.tier === kept?.tier)?.tier;
    if (tier === undefined || typeof kept?.seasonId !== 'string') return null;
    if (typeof kept.rating !== 'number') return null;
    return { seasonId: kept.seasonId, tier, rating: kept.rating };
  } catch {
    return null;
  }
}

function remember(playerId: string, seen: Memory): void {
  try {
    // Effacer d'abord : si l'écriture échoue, l'ancien palier ne fait pas rejouer la fête.
    localStorage.removeItem(storageKey(playerId));
    localStorage.setItem(storageKey(playerId), JSON.stringify(seen));
  } catch {
    // Stockage fermé ou plein : la prochaine visite comptera comme la première.
  }
}
