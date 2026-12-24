import { championIconUrl } from '../champions.ts';
import './champion-icon.css';

/**
 * L'image d'un champion, à côté de son nom : un lecteur d'écran l'ignore donc.
 * Si elle manque, elle se masque en gardant sa place.
 */
export function ChampionIcon({ champion }: { readonly champion: string }) {
  return (
    <img
      src={championIconUrl(champion)}
      alt=""
      className="ak-champion"
      loading="lazy"
      onError={(event) => {
        event.currentTarget.style.visibility = 'hidden';
      }}
    />
  );
}
