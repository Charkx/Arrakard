import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/i18n.tsx';

/** Le nom du site, qui ramène à l'accueil. */
export function Brand() {
  const { t } = useI18n();

  return (
    <Link to="/" className="brand" aria-label={t('nav.home')}>
      <span className="brand-initial">A</span>RRAKARD
    </Link>
  );
}
