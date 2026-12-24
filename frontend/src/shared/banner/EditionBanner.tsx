import type { BannerPattern } from '@arrakis/backend/domain';
import type { ReactNode } from 'react';
import './banner.css';
import { drawingOf, HEIGHT, WIDTH } from './drawings.tsx';

/**
 * La bannière d'une édition, dessinée d'après son motif (`bannerPatternOf`) :
 * en grand sur sa page, en vignette dans une liste. Le dessin est un décor, un
 * lecteur d'écran l'ignore ; la date posée sur une vignette, elle, se lit.
 */
export function EditionBanner({
  pattern,
  size = 'large',
  children,
}: {
  readonly pattern: BannerPattern;
  readonly size?: 'large' | 'thumbnail';
  /** La date d'une vignette : le jour dans un `<b>`, puis le mois. */
  readonly children?: ReactNode;
}) {
  return (
    <span className={`ak-banner ak-banner--${size}`}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {drawingOf(pattern)}
      </svg>
      {children !== undefined && <span className="ak-banner-date">{children}</span>}
    </span>
  );
}
