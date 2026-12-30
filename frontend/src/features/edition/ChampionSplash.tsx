import { championSplashUrl } from '../../shared/champions.ts';

/** La grande illustration d'un champion, en décor. Si elle manque, elle se masque. */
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
      className="ev-splash"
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
