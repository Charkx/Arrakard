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

/** Le texte que Riot demande aux projets de fans, mot pour mot : il ne se traduit pas (ADR 0075). */
const RIOT_NOTICE =
  'Arrakard was created under Riot Games\' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.';

/** Le pied de page : les pages du site, puis Arrakis ailleurs. */
export function Footer() {
  const { t } = useI18n();

  return (
    <footer className="site-footer">
      <div>
        <Brand />
        <p>{t('footer.by')}</p>
        <p>{t('footer.community')}</p>
        <p className="site-footer-notice" lang="en">
          {RIOT_NOTICE}
        </p>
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
