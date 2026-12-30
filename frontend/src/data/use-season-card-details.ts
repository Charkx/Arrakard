import { useLoaded } from './DataContext.tsx';
import type { DataSource } from './data-source.ts';
import type { SeasonCardDetails } from '../shared/components/PlayerCard.tsx';

/** La saison et les joueurs tiennent en un seul texte : `useLoaded` relit quand il change. */
const loadSeasonCardDetails = (source: DataSource, address: string) => {
  const [seasonId = '', playerIds = ''] = address.split('/');
  return source.loadSeasonCardDetails(seasonId, playerIds === '' ? [] : playerIds.split(','));
};

/**
 * Ce que les cartes de ces joueurs montrent en plus de leur note dans une saison donnée : leurs
 * champions et leurs badges de cette saison. Lus après la page, qui ne les attend pas et ne dit
 * rien d'un échec.
 */
export function useSeasonCardDetails(
  seasonId: string,
  playerIds: readonly string[],
): (playerId: string) => SeasonCardDetails | undefined {
  const loaded = useLoaded(loadSeasonCardDetails, `${seasonId}/${playerIds.join(',')}`);
  return (playerId) => (loaded.status === 'ready' ? loaded.data.get(playerId) : undefined);
}
