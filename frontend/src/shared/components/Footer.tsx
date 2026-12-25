import { Link } from 'react-router-dom';
import { DISCORD_INVITE } from '../discord-invite.ts';
import { useI18n } from '../i18n/i18n.tsx';
import { Brand } from './Brand.tsx';
import { SiteLinks } from './SiteLinks.tsx';

/** Les sites d'Arrakis. Des noms propres : rien à traduire. */
const ARRAKIS_SITES = [
  { name: 'Arrakis Esport', url: 'https://www.arrakis-esport.fr/' },
  { name: 'Discord', url: DISCORD_INVITE },
  { name: 'Twitch', url: 'https://www.twitch.tv/arrakis_esport' },
];

/** Le pied de page : les pages du site, puis Arrakis ailleurs. */
export function Footer() {
  const { t } = useI18n();

  return (
    <footer className="site-footer">
      <div>
        <Brand />
        <p>{t('footer.by')}</p>
        <p>{t('footer.community')}</p>
      </div>
      <nav aria-label={t('footer.nav')}>
        <SiteLinks />
        <Link to="/how-it-works">{t('how.title')}</Link>
        <Link to="/album">{t('album.title')}</Link>
        <Link to="/patch-notes">{t('patch.title')}</Link>
      </nav>
      <nav aria-label={t('footer.networks')}>
        {ARRAKIS_SITES.map(({ name, url }) => (
          <a key={url} href={url} rel="noreferrer">
            {name}
          </a>
        ))}
      </nav>
    </footer>
  );
}
