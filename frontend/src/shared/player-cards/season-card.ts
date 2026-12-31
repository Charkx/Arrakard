import {
  shownBadges,
  shownCustomization,
  type CardBadge,
  type Career,
  type StoredLook,
} from '@arrakis/backend/domain';
import type { CardDetails } from '../components/PlayerCard.tsx';

/**
 * Ce qu'une petite carte montre d'une saison. Le titre, le fond et les badges choisis sont ceux
 * d'aujourd'hui : une ancienne carte ne les porte pas (ADR 0078, ADR 0081).
 */
export function seasonCardDetails({
  seasonId,
  isCurrent,
  champions,
  badges,
  customization,
}: {
  readonly seasonId: string;
  readonly isCurrent: boolean;
  readonly champions: readonly string[];
  /** Tous ses badges (`wonBadgesOf`) ; undefined s'ils ne se lisent pas. */
  readonly badges: Parameters<typeof shownBadges>[0] | undefined;
  readonly customization:
    | {
        readonly look: StoredLook;
        readonly career: Career;
        readonly chosenBadges?: readonly string[] | undefined;
      }
    | undefined;
}): CardDetails {
  const shown: readonly CardBadge[] | undefined =
    badges && shownBadges(badges, seasonId, isCurrent ? customization?.chosenBadges : undefined);
  return {
    champions,
    badges: shown,
    ...(isCurrent && customization && shownCustomization(customization.look, customization.career)),
  };
}
