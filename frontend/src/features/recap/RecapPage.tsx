import { Link, useParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import type { RecapPageData, NamedRiser } from './recap.ts';
import './recap.css';

const loadRecap = (source: DataSource, publicationId: string): Promise<RecapPageData | null> =>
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
        <Link to="/leaderboard" className="navbar-link">
          {t('edition.toLeaderboard')}
        </Link>
      </div>
    );
  }
  return <Recap recap={loaded.data} />;
}

function Recap({ recap }: { readonly recap: RecapPageData }) {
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
          <p className="recap-date">{t('recap.date', { date })}</p>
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
            <Results recap={recap} />
            <Risers risers={recap.risers} />
          </div>
        )}
      </Block>
    </div>
  );
}

function Results({ recap }: { readonly recap: RecapPageData }) {
  const { t } = useI18n();
  const form = usePluralForm();
  const { winnerTeam, eventMvp, tierChangeCount, newcomerCount } = recap;
  // Rien à dire à gauche : « Qui monte » prend toute la place.
  if (winnerTeam === null && eventMvp === null && tierChangeCount === 0 && newcomerCount === 0) {
    return null;
  }

  return (
    <div className="recap-results">
      {winnerTeam !== null && (
        <div>
          <p className="recap-label">{t('recap.winner')}</p>
          <p className="recap-winner">{winnerTeam}</p>
        </div>
      )}
      {tierChangeCount > 0 && (
        <p>{t(`recap.tierChanges.${form(tierChangeCount)}`, { n: tierChangeCount })}</p>
      )}
      {newcomerCount > 0 && (
        <p>{t(`recap.newcomers.${form(newcomerCount)}`, { n: newcomerCount })}</p>
      )}
      {eventMvp !== null && (
        <p className="recap-mvp">
          <span className="recap-label">{t('edition.mvp')}</span>
          <Link to={`/player/${eventMvp.playerId}`}>{eventMvp.nickname}</Link>
        </p>
      )}
    </div>
  );
}

function Risers({ risers }: { readonly risers: readonly NamedRiser[] }) {
  const { t } = useI18n();
  if (risers.length === 0) return <p className="recap-none">{t('recap.noRiser')}</p>;
  return (
    <div>
      <h2 className="recap-label" id="recap-risers">
        {t('recap.risers')}
      </h2>
      <ul className="recap-risers" aria-labelledby="recap-risers">
        {risers.map((riser) => (
          <li key={riser.playerId}>
            <PlayerAvatar nickname={riser.nickname} tier={riser.tier} />
            <PlayerName nickname={riser.nickname}>
              <Link to={`/player/${riser.playerId}`}>{riser.nickname}</Link>
            </PlayerName>
            <span className="recap-tier">
              {riser.tierUp && <span className="recap-tier-up">{t('recap.tierUp')}</span>}
              <TierLabel tier={riser.tier} />
            </span>
            <span className="recap-gain">+{riser.ratingAfter - riser.ratingBefore}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
