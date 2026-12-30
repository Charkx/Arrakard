import type { CSSProperties } from 'react';
import { regionEmblem } from './region-emblems.tsx';
import { useShownLogo } from './team-logos.ts';
import './identity.css';

/**
 * L'écu d'une équipe : un bouclier détouré de sa couleur, avec son logo (ADR 0079), ou son tag
 * sur une teinte de cette couleur si elle n'en a pas ou s'il ne charge pas. Sa forme le distingue
 * de l'avatar d'un joueur, qui est un hexagone. Une équipe d'un soir porte l'emblème de sa région.
 * Une équipe sans couleur garde un écu neutre.
 */
export function TeamCrest({
  teamTag,
  color,
  teamId,
  name,
}: {
  readonly teamTag: string;
  readonly color?: string | undefined;
  /** L'équipe permanente dont montrer le logo ; absent pour une équipe d'un soir. */
  readonly teamId?: string | undefined;
  /** Le nom d'une équipe d'un soir, pour l'emblème de sa région. */
  readonly name?: string | undefined;
}) {
  const { logo, onLogoError } = useShownLogo(teamId);
  const region = teamId === undefined && name !== undefined ? regionEmblem(name) : undefined;
  const outline = color ?? region?.color;
  return (
    <span
      className="ak-crest"
      style={outline === undefined ? undefined : ({ '--crest-team': outline } as CSSProperties)}
    >
      {logo !== null ? (
        <img
          src={logo}
          alt={teamTag}
          width="300"
          height="336"
          loading="lazy"
          decoding="async"
          onError={onLogoError}
        />
      ) : region ? (
        <svg viewBox="0 0 100 112" aria-hidden="true">
          {region.drawing}
        </svg>
      ) : (
        teamTag
      )}
    </span>
  );
}
