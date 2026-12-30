import { useCallback, useRef, useState } from 'react';
import { useDataSource } from '../../data/DataContext.tsx';
import type { CardDetails } from '../../shared/components/PlayerCard.tsx';

/** Au-delà, l'adresse d'une lecture deviendrait trop longue pour le serveur. */
const PER_READING = 24;

/** Ce que les cartes montrent en plus de leur note, et de quoi le lire pour d'autres cartes. */
export interface GalleryCardDetails {
  readonly detailsOf: (playerId: string) => CardDetails | undefined;
  readonly read: (closedSeasonId: string | null, playerIds: readonly string[]) => void;
}

/**
 * Tout ce que le joueur a choisi aujourd'hui, ou, dans une saison close, ses seuls champions et
 * badges d'alors. Lu après la page, par lots, et une seule fois par joueur tant qu'elle est
 * ouverte. Un lot en échec laisse ses cartes sans détails, sans rien dire ni gêner les autres.
 */
export function useGalleryCardDetails(): GalleryCardDetails {
  const source = useDataSource();
  const asked = useRef(new Set<string>());
  const [known, setKnown] = useState<ReadonlyMap<string, CardDetails>>(new Map());

  const read = useCallback(
    (closedSeasonId: string | null, playerIds: readonly string[]) => {
      const missing = playerIds.filter((id) => !asked.current.has(id));
      for (let start = 0; start < missing.length; start += PER_READING) {
        const batch = missing.slice(start, start + PER_READING);
        for (const id of batch) asked.current.add(id);
        const reading: Promise<ReadonlyMap<string, CardDetails>> =
          closedSeasonId === null
            ? source.loadCardDetails(batch)
            : source.loadSeasonCardDetails(closedSeasonId, batch);
        reading.then(
          (found) => {
            setKnown((before) => new Map([...before, ...found]));
          },
          () => undefined,
        );
      }
    },
    [source],
  );

  return { detailsOf: (playerId) => known.get(playerId), read };
}
