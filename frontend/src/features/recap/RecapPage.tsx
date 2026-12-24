import { Link, useParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import type { RecapData } from '../../shared/recap/recap.ts';
import { RecapResults, RecapRisers } from '../../shared/recap/RecapParts.tsx';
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

  if (loaded.status === 'loading') {
    return (
      <p className="empty-state" role="status">
        {t('common.loading')}
      </p>
    );
  }
  if (loaded.status === 'error') {
    return (
      <p className="empty-state" role="alert">
        {t('recap.error')}
      </p>
    );
  }
  if (loaded.data === null) {
    return (
      <div className="empty-state">
        <h1 className="page-title">{t('recap.notFound')}</h1>
        <p>{t('recap.notFound.message')}</p>
        <Link to="/leaderboard" className="back-link">
          {t('edition.toLeaderboard')}
        </Link>
      </div>
    );
  }
  return <Recap recap={loaded.data} />;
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
    <div className="recap-page">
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
    </div>
  );
}
