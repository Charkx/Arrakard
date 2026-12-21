import type { CSSProperties } from 'react';
import './identity.css';

/**
 * L'écu d'une équipe : un bouclier détouré de sa couleur, rempli d'une teinte
 * de cette couleur, avec son sigle. Sa forme le distingue de l'avatar d'un
 * joueur, qui est un hexagone. Sans couleur, l'écu reste neutre.
 */
export function TeamCrest({
  tag,
  name,
  color,
}: {
  readonly tag: string;
  /** Le nom complet, montré au survol. */
  readonly name?: string;
  readonly color?: string;
}) {
  return (
    <span
      className="ak-crest"
      style={color === undefined ? undefined : ({ '--team': color } as CSSProperties)}
      title={name ?? tag}
    >
      {tag}
    </span>
  );
}
