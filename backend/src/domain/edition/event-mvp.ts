import type { PublicationFact } from '../facts.ts';
import { publicationsInOrder } from '../projection/played.ts';

/** La publication qui désigne le MVP de soirée : la dernière à l'avoir fait (ADR 0048), ou null. */
export const lastDesignatingPublication = (
  publications: readonly PublicationFact[],
): string | null =>
  publicationsInOrder(publications).findLast((p) => p.designatesEventMvp)?.id ?? null;

/**
 * La publication d'une édition qui doit désigner son MVP de soirée (ADR 0050) :
 * celle qui le fait déjà, sinon la dernière. Une publication dont aucun match
 * n'est encore dans `matchIds` ne compte pas. Rend son identifiant, ou null
 * s'il n'en reste aucune.
 */
export function publicationToDesignate(
  publications: readonly PublicationFact[],
  matchIds: readonly string[],
): string | null {
  const current = lastDesignatingPublication(publications);
  const kept = publicationsInOrder(publications).filter((p) =>
    p.matchIds.some((id) => matchIds.includes(id)),
  );
  return (kept.find((p) => p.id === current) ?? kept.at(-1))?.id ?? null;
}
