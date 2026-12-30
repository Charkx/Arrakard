import { Link, matchPath, useLocation } from 'react-router-dom';
import type { TextKey } from '../i18n/dictionary.ts';
import { useI18n } from '../i18n/i18n.tsx';

interface SiteLink {
  readonly to: string;
  readonly label: TextKey;
  /** Les adresses des pages rangées sous ce lien. */
  readonly childPaths?: readonly string[];
}

/** Les pages du menu. Une nouvelle page s'ajoute ici, et paraît aux trois endroits. */
const SITE_LINKS: readonly SiteLink[] = [
  { to: '/', label: 'nav.hub' },
  { to: '/events', label: 'nav.editions', childPaths: ['/event/:id/*'] },
  { to: '/players', label: 'nav.players', childPaths: ['/player/:id', '/compare'] },
  // En attendant la page des saisons (#293) : le classement de la saison en cours.
  { to: '/leaderboard', label: 'nav.seasons' },
];

/** Les liens du site : barre du haut, barre du bas et pied de page. */
export function SiteLinks() {
  const { t } = useI18n();
  const { pathname } = useLocation();

  return SITE_LINKS.map(({ to, label, childPaths }) => (
    <Link key={to} to={to} aria-current={currentOf(pathname, to, childPaths)}>
      {t(label)}
    </Link>
  ));
}

/** « page » sur la page même, « true » sur une page rangée sous ce lien. */
function currentOf(
  pathname: string,
  to: string,
  childPaths: readonly string[] = [],
): 'page' | 'true' | undefined {
  if (matchPath(to, pathname)) return 'page';
  return childPaths.some((path) => matchPath(path, pathname)) ? 'true' : undefined;
}
