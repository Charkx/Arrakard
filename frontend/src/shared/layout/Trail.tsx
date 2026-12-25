import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/i18n.tsx';
import './layout.css';

interface TrailStep {
  readonly to: string;
  readonly label: string;
}

/**
 * Le fil d'Ariane d'une page rangée sous une autre : « Joueurs › Lanterne ». Avec
 * `grandparent`, un étage de plus : « Événements › Ligue D1 › Fiche de match ».
 */
export function Trail({
  grandparent,
  parent,
  current,
}: {
  readonly grandparent?: TrailStep;
  readonly parent: TrailStep;
  readonly current: string;
}) {
  const { t } = useI18n();
  return (
    <nav className="ak-trail" aria-label={t('common.trail')}>
      {grandparent && (
        <>
          <Link to={grandparent.to}>{grandparent.label}</Link>
          <span aria-hidden="true">›</span>
        </>
      )}
      <Link to={parent.to}>{parent.label}</Link>
      <span aria-hidden="true">›</span>
      <span aria-current="page">{current}</span>
    </nav>
  );
}
