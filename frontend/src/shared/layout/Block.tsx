import type { ReactNode } from 'react';
import './layout.css';

/**
 * Le bloc de la charte : fond translucide, coins en équerre. Un en-tête de page
 * n'y entre jamais : il reste au-dessus, sur le fond du site.
 */
export function Block({ children }: { readonly children: ReactNode }) {
  return <div className="ak-block">{children}</div>;
}
