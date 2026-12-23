import type { PublicationFact } from '../facts.ts';
import { publicationsInOrder } from '../projection/played.ts';

/**
 * La publication d'une édition qui désigne un MVP de soirée choisi sans publier
 * (ADR 0050) : la dernière à en avoir désigné un, sinon la dernière tout court.
 * Une publication dont aucun match n'est encore dans `matchIds` ne compte pas.
 * Rend son identifiant, ou null sans publication.
 */
export function designatingPublication(
  publications: readonly PublicationFact[],
  matchIds: readonly string[],
): string | null {
  const kept = publicationsInOrder(publications).filter((p) =>
    p.matchIds.some((id) => matchIds.includes(id)),
  );
  return (kept.findLast((p) => p.designatesEventMvp) ?? kept.at(-1))?.id ?? null;
}
