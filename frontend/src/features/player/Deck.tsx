import { useId, useState, type ReactNode } from 'react';
import { ModuleTitle } from '../../shared/layout/Titles.tsx';

export interface DeckBlock {
  readonly id: string;
  readonly title: string;
  /** Son nom sur le bouton qui le montre. */
  readonly shortTitle: string;
  readonly content: ReactNode;
}

/** Des blocs côte à côte. Sur téléphone, des boutons en montrent un à la fois. */
export function Deck({
  label,
  blocks,
  isFirstWider = false,
}: {
  /** Ce que ces blocs ont en commun : le nom du groupe de boutons. */
  readonly label: string;
  readonly blocks: readonly DeckBlock[];
  /** Sur grand écran, le premier bloc prend plus de place que les autres. */
  readonly isFirstWider?: boolean;
}) {
  const prefix = useId();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const shown = blocks.find(({ id }) => id === chosenId) ?? blocks[0];

  return (
    <div className={`pp-deck${isFirstWider ? ' pp-deck--wide-first' : ''}`}>
      {blocks.length > 1 && (
        <div className="pp-deck-choice" role="group" aria-label={label}>
          {blocks.map(({ id, shortTitle }) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === shown?.id}
              onClick={() => {
                setChosenId(id);
              }}
            >
              {shortTitle}
            </button>
          ))}
        </div>
      )}
      {blocks.map(({ id, title, content }) => (
        <section
          key={id}
          className={`ak-block${id === shown?.id ? ' is-shown' : ''}`}
          aria-labelledby={`${prefix}-${id}`}
        >
          <ModuleTitle>
            <span id={`${prefix}-${id}`}>{title}</span>
          </ModuleTitle>
          {content}
        </section>
      ))}
    </div>
  );
}
