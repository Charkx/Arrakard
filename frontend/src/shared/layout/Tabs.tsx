import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useTabBar } from './use-tab-bar.ts';
import './layout.css';

export interface Tab {
  readonly id: string;
  readonly label: string;
}

/** Où mène chaque touche, depuis l'onglet `index` parmi `count`. */
const MOVES: Record<string, (index: number, count: number) => number> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_index, count) => count - 1,
};

/**
 * Des onglets soulignés, au modèle « tabs » d'ARIA : les flèches, Début et Fin
 * changent d'onglet ; Tab n'arrête que sur l'onglet actif, puis sur son contenu.
 * La page garde l'onglet choisi (`selected`) et seul son contenu est rendu.
 */
export function Tabs({
  label,
  tabs,
  selected,
  onSelect,
  children,
}: {
  readonly label: string;
  readonly tabs: readonly Tab[];
  readonly selected: string;
  readonly onSelect: (id: string) => void;
  readonly children: ReactNode;
}) {
  const prefix = useId();
  const { bar, hidden } = useTabBar(selected, tabs.length);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const tabId = (id: string) => `${prefix}-tab-${id}`;
  const panelId = `${prefix}-panel`;

  function onKeyDown(event: KeyboardEvent, index: number) {
    const move = MOVES[event.key];
    if (move === undefined) return;
    event.preventDefault();
    const next = move(index, tabs.length);
    const target = tabs[next];
    if (target === undefined) return;
    onSelect(target.id);
    buttons.current[next]?.focus();
  }

  const barClass = [
    'ak-tablist',
    ...(hidden.before ? ['ak-tablist--more-before'] : []),
    ...(hidden.after ? ['ak-tablist--more-after'] : []),
  ].join(' ');

  return (
    <div className="ak-tabs">
      <div ref={bar} className={barClass} role="tablist" aria-label={label}>
        {tabs.map((tab, index) => {
          const active = tab.id === selected;
          return (
            <button
              key={tab.id}
              ref={(button) => {
                buttons.current[index] = button;
              }}
              type="button"
              role="tab"
              id={tabId(tab.id)}
              className="ak-tab"
              aria-selected={active}
              aria-controls={active ? panelId : undefined}
              tabIndex={active ? 0 : -1}
              onClick={() => {
                onSelect(tab.id);
              }}
              onKeyDown={(event) => {
                onKeyDown(event, index);
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={panelId} aria-labelledby={tabId(selected)} tabIndex={0}>
        {children}
      </div>
    </div>
  );
}
