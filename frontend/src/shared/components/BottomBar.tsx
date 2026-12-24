import { useI18n } from '../i18n/i18n.tsx';
import { SiteLinks } from './SiteLinks.tsx';

/** La barre du bas : les pages du site, à portée de pouce. Sur téléphone seulement. */
export function BottomBar() {
  const { t } = useI18n();

  return (
    <nav className="bottom-bar" aria-label={t('nav.mobile')}>
      <SiteLinks />
    </nav>
  );
}
