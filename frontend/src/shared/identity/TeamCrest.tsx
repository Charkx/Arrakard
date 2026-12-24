import type { CSSProperties } from 'react';
import './identity.css';

/**
 * L'écu d'une équipe : un bouclier détouré de sa couleur, rempli d'une teinte
 * de cette couleur, avec son tag. Sa forme le distingue de l'avatar d'un
 * joueur, qui est un hexagone. Une équipe sans couleur garde un écu neutre.
 */
export function TeamCrest({
  teamTag,
  color,
}: {
  readonly teamTag: string;
  readonly color?: string | undefined;
}) {
  return (
    <span
      className="ak-crest"
      style={color === undefined ? undefined : ({ '--crest-team': color } as CSSProperties)}
    >
      {teamTag}
    </span>
  );
}
