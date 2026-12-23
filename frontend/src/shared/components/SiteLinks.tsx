import { Link, useLocation } from 'react-router-dom';
import type { TextKey } from '../i18n/dictionary.ts';
import { useI18n } from '../i18n/i18n.tsx';

interface SiteLink {
  readonly to: string;
  readonly label: TextKey;
  /** Le début d'adresse des pages rangées sous ce lien. */
  readonly childPath?: string;
}

/** Les pages du menu. Une nouvelle page s'ajoute ici, et paraît aux trois endroits. */
const SITE_LINKS: readonly SiteLink[] = [
  { to: '/players', label: 'nav.players', childPath: '/player/' },
  { to: '/leaderboard', label: 'nav.leaderboard' },
];

/** Les liens du site : barre du haut, barre du bas et pied de page. */
export function SiteLinks() {
  const { t } = useI18n();
  const { pathname } = useLocation();

  return SITE_LINKS.map(({ to, label, childPath }) => (
    <Link key={to} to={to} aria-current={currentOf(pathname, to, childPath)}>
      {t(label)}
    </Link>
  ));
}

/** « page » sur la page même, « true » sur une page rangée sous ce lien. */
function currentOf(pathname: string, to: string, childPath?: string): 'page' | 'true' | undefined {
  if (pathname === to) return 'page';
  return childPath !== undefined && pathname.startsWith(childPath) ? 'true' : undefined;
}
