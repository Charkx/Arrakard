import { championIconUrl } from '../../shared/champions.ts';

/**
 * L'image d'un champion. Si elle manque, elle se masque en gardant sa place.
 * Le nom va dans `alt`, sauf là où l'image n'est qu'un décor.
 */
export function ChampionIcon({
  champion,
  decorative = false,
}: {
  readonly champion: string;
  readonly decorative?: boolean;
}) {
  return (
    <img
      src={championIconUrl(champion)}
      alt={decorative ? '' : champion}
      className="ev-champion"
      loading="lazy"
      onError={(event) => {
        event.currentTarget.style.visibility = 'hidden';
      }}
    />
  );
}
