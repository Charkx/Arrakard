import type { ReactNode } from 'react';
import './layout.css';

export interface Filter {
  readonly id: string;
  readonly label: string;
  /** Un dessin devant le texte ; un lecteur d'écran l'ignore. */
  readonly icon?: ReactNode;
}

/**
 * Une rangée de filtres, au style des onglets (texte souligné lavande). Un
 * filtre trie la liste en dessous au lieu d'ouvrir un contenu : ce sont des
 * boutons à bascule (`aria-pressed`), et la rangée passe à la ligne.
 */
export function Filters({
  label,
  filters,
  selected,
  onSelect,
}: {
  readonly label: string;
  readonly filters: readonly Filter[];
  readonly selected: string;
  readonly onSelect: (id: string) => void;
}) {
  return (
    <div className="ak-filters" role="group" aria-label={label}>
      {filters.map((filter) => (
        <button
          key={filter.id}
          type="button"
          className="ak-tab"
          aria-pressed={filter.id === selected}
          onClick={() => {
            onSelect(filter.id);
          }}
        >
          {filter.icon !== undefined && (
            <span className="ak-tab-icon" aria-hidden="true">
              {filter.icon}
            </span>
          )}
          {filter.label}
        </button>
      ))}
    </div>
  );
}
