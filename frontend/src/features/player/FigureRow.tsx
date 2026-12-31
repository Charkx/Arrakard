import type { ReactNode } from 'react';

/** Un chiffre et son nom, sur une ligne d'une liste `pp-figures`. */
export function FigureRow({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
