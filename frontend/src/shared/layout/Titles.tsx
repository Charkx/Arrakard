import type { ReactNode } from 'react';
import './layout.css';

/** Titre de section : grand, trait lavande à gauche, lien éventuel à droite. */
export function SectionTitle({
  children,
  action,
}: {
  readonly children: ReactNode;
  readonly action?: ReactNode;
}) {
  return (
    <div className="ak-section-title">
      <h2>{children}</h2>
      {action}
    </div>
  );
}

/** Titre de module : petites capitales, trait lavande à gauche. */
export function ModuleTitle({ children }: { readonly children: ReactNode }) {
  return <h3 className="ak-module-title">{children}</h3>;
}
