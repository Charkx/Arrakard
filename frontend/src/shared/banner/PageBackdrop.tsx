import type { ReactNode } from 'react';
import './banner.css';
import './page-banner.css';

/**
 * Le fond de la bannière d'une page : le ciel étoilé de la charte (ADR 0076), puis le dessin qu'on
 * lui donne. Un décor : un lecteur d'écran l'ignore.
 */
export function PageBackdrop({ children }: { readonly children?: ReactNode }) {
  return (
    <div className="ak-page-backdrop ak-sky" aria-hidden="true">
      {children}
    </div>
  );
}
