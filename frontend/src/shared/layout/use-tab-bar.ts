import { useLayoutEffect, useRef, useState } from 'react';

/** De quel côté de la barre il reste des onglets hors de vue. */
interface HiddenTabs {
  readonly before: boolean;
  readonly after: boolean;
}

/**
 * Sur un écran étroit, la barre d'onglets défile : amène l'onglet choisi en son milieu, donc
 * loin des fondus, et dit de quel côté il en reste. Seule la barre défile, jamais la page
 * (`scrollIntoView` bougerait les deux), et sans animation.
 */
export function useTabBar(selected: string, count: number) {
  const bar = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<HiddenTabs>({ before: false, after: false });

  useLayoutEffect(() => {
    const element = bar.current;
    if (element === null) return;

    const look = () => {
      // Un pixel de marge : le navigateur arrondit ces mesures.
      const before = element.scrollLeft > 1;
      const after = element.scrollWidth - element.clientWidth - element.scrollLeft > 1;
      setHidden((last) =>
        last.before === before && last.after === after ? last : { before, after },
      );
    };
    const showSelected = () => {
      const tab = element.querySelector('[aria-selected="true"]');
      if (tab === null) return;
      const [outer, inner] = [element.getBoundingClientRect(), tab.getBoundingClientRect()];
      element.scrollLeft += inner.left + inner.width / 2 - (outer.left + outer.width / 2);
      look();
    };

    showSelected();
    element.addEventListener('scroll', look, { passive: true });
    // L'écran tourne, la police arrive ou la langue change : les onglets changent de largeur.
    const sizes = new ResizeObserver(showSelected);
    for (const sized of [element, ...element.children]) sizes.observe(sized);
    return () => {
      element.removeEventListener('scroll', look);
      sizes.disconnect();
    };
  }, [selected, count]);

  return { bar, hidden };
}
