import { NavLink } from 'react-router-dom';
import { useI18n } from '../i18n/i18n.tsx';
import { Brand } from './Brand.tsx';
import { DiscordLogo } from './DiscordLogo.tsx';
import { SiteLinks } from './SiteLinks.tsx';

/** La barre du haut : la marque, les pages, la langue, la connexion. */
export function Navbar() {
  const { t, otherLanguage, setLanguage } = useI18n();

  return (
    <header className="navbar">
      <Brand />
      {/* Sur téléphone, la barre du bas remplace ces liens. */}
      <nav className="navbar-links" aria-label={t('nav.main')}>
        <SiteLinks />
      </nav>
      <div className="navbar-end">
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
        <NavLink to="/login" className="navbar-sign-in">
          <DiscordLogo />
          <span className="navbar-sign-in-text">{t('nav.login')}</span>
        </NavLink>
      </div>
    </header>
  );
}
