import { useState } from 'react';
import type { CardDetails } from '../shared/components/PlayerCard.tsx';
import { useLoaded } from './DataContext.tsx';
import type { DataSource } from './data-source.ts';

const NONE: ReadonlyMap<string, CardDetails> = new Map();

/** Un UUID n'a pas de virgule : la liste tient dans un texte, qu'on compare d'un affichage à l'autre. */
const loadCardDetails = (source: DataSource, playerIds: string) =>
  source.loadCardDetails(playerIds === '' ? [] : playerIds.split(','));

/**
 * Les champions, le titre et le fond des cartes d'une page, par joueur. Lus après elle : la page
 * s'affiche sans les attendre, et ne dit rien d'un échec. Ce qui est déjà lu reste pendant une
 * nouvelle lecture : au podium, changer de rôle ne vide pas la carte de qui y reste.
 */
export function useCardDetails(playerIds: readonly string[]): ReadonlyMap<string, CardDetails> {
  const loaded = useLoaded(loadCardDetails, playerIds.join(','));
  const [known, setKnown] = useState({ latest: NONE, all: NONE });
  if (loaded.status === 'ready' && loaded.data !== known.latest) {
    setKnown({ latest: loaded.data, all: new Map([...known.all, ...loaded.data]) });
  }
  return known.all;
}
