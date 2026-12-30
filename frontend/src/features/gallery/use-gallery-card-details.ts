import { useState } from 'react';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import type { CardDetails } from '../../shared/components/PlayerCard.tsx';

/** Au-delà, l'adresse d'une lecture deviendrait trop longue pour le serveur. */
const PER_READING = 24;

const NONE: ReadonlyMap<string, CardDetails> = new Map();

/** La saison close et les joueurs tiennent en un seul texte : `useLoaded` relit quand il change. */
async function loadBatch(
  source: DataSource,
  address: string,
): Promise<ReadonlyMap<string, CardDetails>> {
  const [closedSeasonId = '', joined = ''] = address.split('/');
  if (joined === '') return NONE;
  const ids = joined.split(',');
  const found: ReadonlyMap<string, CardDetails> =
    closedSeasonId === ''
      ? await source.loadCardDetails(ids)
      : await source.loadSeasonCardDetails(closedSeasonId, ids);
  // Un joueur sans réponse compte comme lu : on ne le redemande pas.
  return new Map(ids.map((id) => [id, found.get(id) ?? {}]));
}

/**
 * Ce que les cartes d'une saison montrent en plus de leur note : tout ce que le joueur a choisi
 * aujourd'hui, ou, dans une saison close, ses seuls champions et badges d'alors. Lu après la page,
 * par lots, et une seule fois par joueur : une recherche ne relit rien. Elle ne dit rien d'un échec.
 */
export function useGalleryCardDetails(
  closedSeasonId: string | null,
  playerIds: readonly string[],
): (playerId: string) => CardDetails | undefined {
  const [known, setKnown] = useState({ latest: NONE, all: NONE });
  const missing = playerIds.filter((id) => !known.all.has(id)).slice(0, PER_READING);
  const loaded = useLoaded(loadBatch, `${closedSeasonId ?? ''}/${missing.join(',')}`);
  if (loaded.status === 'ready' && loaded.data !== known.latest) {
    setKnown({ latest: loaded.data, all: new Map([...known.all, ...loaded.data]) });
  }
  return (playerId) => known.all.get(playerId);
}
