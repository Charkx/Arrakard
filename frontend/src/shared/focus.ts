import { useEffect, useRef, type RefObject } from 'react';

/** Donne le focus à une zone. Elle ne le prend qu'à cet instant, pas à chaque clic dedans. */
export function focusArea(area: HTMLElement | null, options?: FocusOptions): void {
  if (area === null) return;
  area.tabIndex = -1;
  area.focus(options);
  area.addEventListener(
    'blur',
    () => {
      area.removeAttribute('tabindex');
    },
    { once: true },
  );
}

/**
 * Où reprendre quand ce qui avait le focus vient de disparaître : la ref rendue le reçoit
 * quand `moment` change, seulement si personne ne l'a plus. L'utilisateur qui est déjà
 * passé ailleurs y reste. `undefined` : rien n'est encore affiché.
 */
export function useLostFocus<T extends HTMLElement>(moment: unknown): RefObject<T | null> {
  const target = useRef<T>(null);
  const seen = useRef(moment);
  useEffect(() => {
    const before = seen.current;
    seen.current = moment;
    if (before === undefined || before === moment) return;
    if (document.activeElement === document.body) {
      focusArea(target.current, { preventScroll: true });
    }
  }, [moment]);
  return target;
}
