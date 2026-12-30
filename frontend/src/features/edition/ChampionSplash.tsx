import { championSplashUrl } from '../../shared/champions.ts';

/** La grande illustration d'un champion, en décor. Si elle manque, elle se masque. */
export function ChampionSplash({ champion }: { readonly champion: string }) {
  return (
    <img
      className="ev-splash"
      src={championSplashUrl(champion)}
      alt=""
      loading="lazy"
      decoding="async"
      onError={(event) => {
        event.currentTarget.style.visibility = 'hidden';
      }}
    />
  );
}
