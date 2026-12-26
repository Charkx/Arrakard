import type { ReactNode } from 'react';
import './layout.css';

/** Titre de page, avec un lien à droite. */
export function PageTitle({
  children,
  action,
}: {
  readonly children: ReactNode;
  readonly action: ReactNode;
}) {
  return (
    <div className="ak-page-title">
      <h1 className="page-title">{children}</h1>
      {action}
    </div>
  );
}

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

/** Titre de module : petites capitales, trait lavande à gauche. Son niveau suit la page. */
export function ModuleTitle({
  level = 3,
  children,
}: {
  readonly level?: 2 | 3;
  readonly children: ReactNode;
}) {
  const Heading = `h${level}` as const;
  return <Heading className="ak-module-title">{children}</Heading>;
}
