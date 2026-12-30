import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/i18n.tsx';

/** La marque, le blason et le nom du site, qui ramène à l'accueil. */
export function Brand() {
  const { t } = useI18n();

  return (
    <Link to="/" className="brand" aria-label={t('nav.home')}>
      <img className="brand-emblem" src="/brand/emblem.svg" alt="" />
      <img className="brand-wordmark" src="/brand/wordmark.svg" alt="" />
    </Link>
  );
}
