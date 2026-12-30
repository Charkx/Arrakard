import type { CardDetails } from '../shared/components/PlayerCard.tsx';
import { useCardDetails } from './use-card-details.ts';
import { useSeasonCardDetails } from './use-season-card-details.ts';

/** La saison dont des cartes portent la note ; sans identifiant, celle d'aujourd'hui. */
export interface CardSeason {
  readonly seasonId: string | null;
  readonly seasonClosed: boolean;
}

/**
 * Ce que montrent les cartes d'une saison en plus de leur note. Dans une saison close : les
 * champions et les badges de cette saison, sans le titre ni le fond, qui sont ceux d'aujourd'hui.
 */
export function useCardDetailsIn(
  { seasonId, seasonClosed }: CardSeason,
  playerIds: readonly string[],
): (playerId: string) => CardDetails | undefined {
  const isPast = seasonClosed && seasonId !== null;
  // Sans joueur, une lecture ne demande rien au serveur.
  const today = useCardDetails(isPast ? [] : playerIds);
  const then = useSeasonCardDetails(seasonId ?? '', isPast ? playerIds : []);
  return isPast ? then : (playerId) => today.get(playerId);
}
