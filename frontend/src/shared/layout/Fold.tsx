import type { ReactNode } from 'react';
import './layout.css';

/** Ce qui se déplie au clic : le détail que la page n'affiche pas d'emblée. */
export function Fold({
  summary,
  children,
}: {
  readonly summary: string;
  readonly children: ReactNode;
}) {
  return (
    <details className="ak-fold">
      <summary>{summary}</summary>
      {children}
    </details>
  );
}
