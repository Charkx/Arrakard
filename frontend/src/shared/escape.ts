import { useEffect, useRef } from 'react';

/** Ce qu'Échap peut fermer, du plus ancien au plus récent. */
const opened: object[] = [];

/**
 * Échap ferme ce qui est ouvert, où que soit le focus, une chose à la fois : la dernière
 * ouverte. `onEscape` décide s'il ferme, par exemple pas pendant un envoi.
 */
export function useEscape(isOpen: boolean, onEscape: () => void): void {
  const latest = useRef(onEscape);
  useEffect(() => {
    latest.current = onEscape;
  });
  useEffect(() => {
    if (!isOpen) return;
    const self = {};
    opened.push(self);
    const close = (event: KeyboardEvent) => {
      // Dans une saisie composée (accents, japonais), Échap annule seulement la composition.
      if (event.key !== 'Escape' || event.isComposing || opened.at(-1) !== self) return;
      latest.current();
    };
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('keydown', close);
      opened.splice(opened.indexOf(self), 1);
    };
  }, [isOpen]);
}
