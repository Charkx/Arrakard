import { Navigate, useParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { NotFound } from '../../shared/layout/NotFound.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { recapPath } from '../../shared/recap/recap.ts';

const loadRecapEdition = (source: DataSource, publicationId: string): Promise<string | null> =>
  source.loadRecapEdition(publicationId);

/**
 * L'ancienne adresse d'un récap, que portent les annonces Discord déjà parties (ADR 0080) : elle
 * mène à la page de son édition, qui le montre.
 */
export function RecapPage() {
  const { t } = useI18n();
  const { id = '' } = useParams();
  const loaded = useLoaded(loadRecapEdition, id);
  const isUnknown = loaded.status === 'ready' && loaded.data === null;
  usePageTitle(t(isUnknown ? 'recap.notFound' : 'recap.title'));

  return (
    <LoadArea
      status={loaded.status}
      error={t('recap.error')}
      onRetry={loaded.retry}
      header={!isUnknown && <h1 className="page-title">{t('recap.title')}</h1>}
    >
      {loaded.status === 'ready' &&
        (loaded.data === null ? (
          <NotFound
            title={t('recap.notFound')}
            message={t('recap.notFound.message')}
            back={t('edition.toLeaderboard')}
          />
        ) : (
          <Navigate to={recapPath({ editionId: loaded.data, publicationId: id })} replace />
        ))}
    </LoadArea>
  );
}
