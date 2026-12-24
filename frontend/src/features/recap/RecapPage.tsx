import { Link, useParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { NotFound } from '../../shared/layout/NotFound.tsx';
import type { RecapData } from '../../shared/recap/recap.ts';
import { RecapResults, RecapRisers } from '../../shared/recap/RecapParts.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import './recap.css';

const loadRecap = (source: DataSource, publicationId: string): Promise<RecapData | null> =>
  source.loadRecap(publicationId);

/**
 * La page d'un récap (cas d'usage V11) : ce qu'une publication a changé. C'est
 * l'adresse que porte l'annonce Discord. Elle reprend le bloc « Dernière
 * édition » de la maquette (`hub`), qui n'a pas de page à lui.
 */
export function RecapPage() {
  const { t } = useI18n();
  const { id = '' } = useParams();
  const loaded = useLoaded(loadRecap, id);
  usePageTitle(
    loaded.status !== 'ready'
      ? t('recap.title')
      : (loaded.data?.editionName ?? t('recap.notFound')),
  );

  return (
    <LoadArea
      className="recap-page"
      status={loaded.status}
      error={t('recap.error')}
      onRetry={loaded.retry}
      header={
        loaded.status !== 'ready' && (
          <header>
            <p className="recap-label">{'\u00a0'}</p>
            <h1 className="page-title">{t('recap.title')}</h1>
          </header>
        )
      }
    >
      {loaded.status === 'ready' &&
        (loaded.data === null ? (
          <NotFound
            title={t('recap.notFound')}
            message={t('recap.notFound.message')}
            back={t('edition.toLeaderboard')}
          />
        ) : (
          <Recap recap={loaded.data} />
        ))}
    </LoadArea>
  );
}

function Recap({ recap }: { readonly recap: RecapData }) {
  const { t, language } = useI18n();
  const date = new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  }).format(new Date(recap.publishedAt));

  return (
    <>
      <header className="recap-head">
        <div>
          <p className="recap-label">{t('recap.date', { date })}</p>
          <h1 className="page-title">{recap.editionName}</h1>
        </div>
        <Link className="recap-details" to={`/event/${recap.editionId}`}>
          {t('recap.details')}
        </Link>
      </header>
      <Block>
        {recap.emptied ? (
          <p className="recap-none">{t('recap.emptied')}</p>
        ) : (
          <div className="recap-columns">
            <RecapResults recap={recap} />
            <RecapRisers risers={recap.risers} />
          </div>
        )}
      </Block>
    </>
  );
}
