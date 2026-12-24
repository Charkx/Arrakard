import { useEffect } from 'react';

/** Le nom de la page dans l'onglet du navigateur : c'est ce qu'un lecteur d'écran lit en premier. */
export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · Arrakis`;
  }, [title]);
}
