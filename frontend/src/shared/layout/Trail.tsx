import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/i18n.tsx';
import './layout.css';

/** Le fil d'Ariane d'une page rangée sous une autre : « Joueurs › Lanterne ». */
export function Trail({
  parent,
  current,
}: {
  readonly parent: { readonly to: string; readonly label: string };
  readonly current: string;
}) {
  const { t } = useI18n();
  return (
    <nav className="ak-trail" aria-label={t('common.trail')}>
      <Link to={parent.to}>{parent.label}</Link>
      <span aria-hidden="true">›</span>
      <span aria-current="page">{current}</span>
    </nav>
  );
}
