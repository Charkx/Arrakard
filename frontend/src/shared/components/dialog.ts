import { useLayoutEffect, useRef, type MouseEvent, type SyntheticEvent } from 'react';
import { useEscape } from '../escape.ts';
import './dialog.css';

/**
 * Une vraie fenêtre modale : le navigateur y garde le focus, et le rend au bouton à la fermeture.
 * Échap ou un clic à côté la ferment, sauf si `canClose` refuse, par exemple pendant un envoi.
 * `props` va sur un `<dialog>` dont le contenu couvre toute la surface.
 */
export function useDialog(onClose: () => void, canClose: () => boolean = () => true) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedInside = useRef(false);

  // Avant l'affichage, pour que la première lettre tapée après l'ouverture arrive dans la fenêtre.
  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);

  const close = () => {
    if (!canClose()) return;
    // La fenêtre du navigateur d'abord : c'est elle qui rend le focus au bouton. Son événement
    // `close` ne part qu'après : sans `onClose` ici, rouvrir aussitôt resterait sans effet.
    dialog.current?.close();
    onClose();
  };
  // Échap ne ferme qu'elle, pas ce qui est ouvert dessous dans la page.
  useEscape(true, close);

  return {
    close,
    props: {
      ref: dialog,
      onClose: () => {
        // Le navigateur peut passer outre `onCancel` au deuxième essai : elle se rouvre.
        if (canClose()) onClose();
        else dialog.current?.showModal();
      },
      onCancel: (event: SyntheticEvent) => {
        if (!canClose()) event.preventDefault();
      },
      onMouseDown: ({ target }: MouseEvent) => {
        pressedInside.current = target !== dialog.current;
      },
      onClick: ({ target }: MouseEvent) => {
        // Le contenu couvre toute la fenêtre : un clic sur elle-même est un clic à côté. Un texte
        // sélectionné jusque dehors finit aussi par un clic sur elle : il a commencé dedans.
        if (target === dialog.current && !pressedInside.current) close();
        pressedInside.current = false;
      },
    },
  };
}
