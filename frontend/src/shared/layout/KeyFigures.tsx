import type { ReactNode } from 'react';
import './layout.css';

export interface KeyFigure {
  readonly label: string;
  readonly value: ReactNode;
  /** Une précision sous la valeur : « 18 V · 9 D », « +14 depuis IH #5 ». */
  readonly detail?: ReactNode;
}

/** Une rangée de chiffres clés : libellé au-dessus, valeur dessous, séparés par des filets. */
export function KeyFigures({ figures }: { readonly figures: readonly KeyFigure[] }) {
  return (
    <dl className="ak-key-figures">
      {figures.map((figure) => (
        <div key={figure.label} className="ak-key-figure">
          <dt>{figure.label}</dt>
          <dd>
            <span className="ak-key-figure-value">{figure.value}</span>
            {figure.detail === undefined ? null : (
              <span className="ak-key-figure-detail">{figure.detail}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
