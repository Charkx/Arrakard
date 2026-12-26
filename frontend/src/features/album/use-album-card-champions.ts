import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import type { CardDetails } from '../../shared/components/PlayerCard.tsx';

/** Ni titre ni fond : ce sont des choix d'aujourd'hui, pas de l'époque. */
export type AlbumCardDetails = Pick<CardDetails, 'champions'>;

/** La saison et les joueurs tiennent en un seul texte : `useLoaded` relit quand il change. */
const loadAlbumCardChampions = (source: DataSource, address: string) => {
  const [seasonId = '', playerIds = ''] = address.split('/');
  return source.loadAlbumCardChampions(seasonId, playerIds === '' ? [] : playerIds.split(','));
};

/**
 * Ce que les cartes de ces joueurs montrent en plus de leur note dans l'album : leurs champions
 * de sa saison. Lus après la page, qui ne les attend pas et ne dit rien d'un échec.
 */
export function useAlbumCardChampions(
  seasonId: string,
  playerIds: readonly string[],
): (playerId: string) => AlbumCardDetails | undefined {
  const loaded = useLoaded(loadAlbumCardChampions, `${seasonId}/${playerIds.join(',')}`);
  return (playerId) => {
    const champions = loaded.status === 'ready' ? loaded.data.get(playerId) : undefined;
    return champions && { champions };
  };
}
