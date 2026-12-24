import { useEffect } from 'react';
import { useI18n } from './i18n/i18n.tsx';

/** Le nom de la page dans l'onglet du navigateur : c'est ce qu'un lecteur d'écran lit en premier. */
export function usePageTitle(title: string): void {
  const { t } = useI18n();
  const site = t('site.name');
  useEffect(() => {
    document.title = `${title} · ${site}`;
  }, [title, site]);
}
