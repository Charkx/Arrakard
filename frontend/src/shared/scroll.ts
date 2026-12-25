import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router-dom';

/**
 * La hauteur de défilement d'une page à l'autre : un lien ouvre sa page en haut, Retour et
 * Avancer retrouvent la hauteur quittée. Changer seulement les paramètres de l'adresse ne
 * bouge rien.
 *
 * Le navigateur restaure déjà la hauteur au Retour, mais une seule fois, tout de suite : une
 * page encore en chargement est trop courte, et il s'arrête à son bas. On recommence donc à
 * chaque fois qu'elle grandit, jusqu'à la hauteur voulue ou au premier geste de l'utilisateur.
 */
export function usePageScroll(): void {
  const { key, pathname } = useLocation();
  const navigationType = useNavigationType();
  /** La hauteur quittée, pour chaque étape de l'historique. */
  const [saved] = useState(readHeights);
  const seen = useRef(pathname);

  // Avant l'affichage : la nouvelle page ne se montre jamais à l'ancienne hauteur.
  useLayoutEffect(() => {
    const isNewPage = seen.current !== pathname;
    seen.current = pathname;
    const isReturn = isNewPage && navigationType === NavigationType.Pop;
    if (isNewPage && !isReturn) window.scrollTo(0, 0);

    const wanted = isReturn ? saved.get(key) : undefined;
    const restoring = wanted === undefined ? null : restoreHeight(wanted);
    const save = () => {
      // Tant que la page se remplit, sa hauteur du moment n'est pas celle à retenir.
      if (restoring?.isWaiting() !== true) saved.set(key, window.scrollY);
    };
    save();
    window.addEventListener('scroll', save);
    return () => {
      window.removeEventListener('scroll', save);
      restoring?.stop();
    };
  }, [key, pathname, navigationType, saved]);

  // Un rechargement vide la mémoire, pas l'historique : les hauteurs lui survivent.
  useEffect(() => {
    const keep = () => {
      keepHeights(saved);
    };
    window.addEventListener('pagehide', keep);
    return () => {
      window.removeEventListener('pagehide', keep);
    };
  }, [saved]);
}

const STORAGE_KEY = 'scroll-heights';

/** Les hauteurs gardées avant un rechargement ; aucune si le stockage est fermé ou abîmé. */
function readHeights(): Map<string, number> {
  try {
    const kept = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, number>;
    return new Map(Object.entries(kept));
  } catch {
    return new Map();
  }
}

function keepHeights(heights: ReadonlyMap<string, number>): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(heights)));
  } catch {
    // Stockage fermé ou plein : Retour dépendra du navigateur seul.
  }
}

// `wheel` : sur une page trop courte, la molette ne fait rien défiler, mais dit l'intention.
const GESTURES = ['pointerdown', 'keydown', 'wheel'] as const;

/** Descend à `wanted`, en plusieurs fois si la page est encore trop courte. */
function restoreHeight(wanted: number) {
  let placed = 0;
  let waiting = true;
  const place = () => {
    window.scrollTo(0, wanted);
    placed = window.scrollY;
    // Un écran peut arrondir la hauteur demandée.
    if (placed > wanted - 1) stop();
  };
  // Un défilement qu'on n'a pas demandé vient de l'utilisateur : molette, barre, clavier.
  const onScroll = () => {
    if (window.scrollY !== placed) stop();
  };
  const growth = new ResizeObserver(place);
  const stop = () => {
    waiting = false;
    growth.disconnect();
    window.removeEventListener('scroll', onScroll);
    for (const gesture of GESTURES) window.removeEventListener(gesture, stop);
  };

  growth.observe(document.documentElement);
  window.addEventListener('scroll', onScroll);
  for (const gesture of GESTURES) window.addEventListener(gesture, stop);
  place();
  return { isWaiting: () => waiting, stop };
}
