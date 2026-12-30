import { championSplashUrl } from '../champions.ts';
import './champion-splash.css';

/**
 * La grande illustration d'un champion, en décor : la page lui donne sa place et sa taille. Si elle
 * manque, elle se masque.
 */
export function ChampionSplash({
  champion,
  loading,
}: {
  readonly champion: string;
  /** `eager` pour celle qu'on voit en arrivant : l'attendre la ferait paraître en retard. */
  readonly loading: 'eager' | 'lazy';
}) {
  return (
    <img
      className="ak-champion-splash"
      src={championSplashUrl(champion)}
      alt=""
      loading={loading}
      decoding="async"
      onError={(event) => {
        event.currentTarget.style.visibility = 'hidden';
      }}
    />
  );
}
