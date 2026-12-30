import type { ReactNode } from 'react';
import { useI18n } from '../i18n/i18n.tsx';
import { Brand } from './Brand.tsx';
import { SiteLinks } from './SiteLinks.tsx';

/**
 * La barre du haut : la marque, les pages, la recherche, la langue et le compte. L'appelant
 * fournit la recherche et le compte : `shared/` ne connaît ni les données ni la connexion
 * (ADR 0029).
 */
export function Navbar({
  search,
  account,
}: {
  readonly search: ReactNode;
  readonly account: ReactNode;
}) {
  const { t, otherLanguage, setLanguage } = useI18n();

  return (
    <header className="navbar">
      <Brand />
      {/* Sur téléphone, la barre du bas remplace ces liens. */}
      <nav className="navbar-links" aria-label={t('nav.main')}>
        <SiteLinks />
      </nav>
      <div className="navbar-end">
        {search}
        <button
          type="button"
          className="lang-toggle"
          lang={otherLanguage}
          aria-label={t('lang.switch.label')}
          title={t('lang.switch.label')}
          onClick={() => {
            setLanguage(otherLanguage);
          }}
        >
          {t('lang.switch')}
        </button>
        {account}
      </div>
    </header>
  );
}
