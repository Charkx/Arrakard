import { useCardDetails } from '../../data/use-card-details.ts';
import { useSeasonCardChampions } from '../../data/use-season-card-champions.ts';
import type { CardDetails } from '../../shared/components/PlayerCard.tsx';
import type { EditionHeader } from './edition.ts';

/** La saison d'une édition : celle dont ses cartes portent la note et le nom. */
export type EditionSeason = Pick<EditionHeader, 'seasonId' | 'seasonName' | 'seasonClosed'>;

/**
 * Ce que montrent les cartes d'une édition en plus de leur note. Dans une saison close, comme dans
 * l'album : les champions de cette saison, sans le titre ni le fond, qui sont ceux d'aujourd'hui.
 */
export function useEditionCardDetails(
  { seasonId, seasonClosed }: EditionSeason,
  playerIds: readonly string[],
): (playerId: string) => CardDetails | undefined {
  const isPast = seasonClosed && seasonId !== null;
  // Sans joueur, une lecture ne demande rien au serveur.
  const today = useCardDetails(isPast ? [] : playerIds);
  const then = useSeasonCardChampions(seasonId ?? '', isPast ? playerIds : []);
  return isPast ? then : (playerId) => today.get(playerId);
}
