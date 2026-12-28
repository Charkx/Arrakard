import type { Tier } from '@arrakis/backend/domain';
import { Link } from 'react-router-dom';
import { useCopy } from '../../shared/copy.ts';
import { useDateText } from '../../shared/i18n/date-text.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { recapUrl } from '../../shared/recap/recap.ts';
import { RecapPlayers, RecapResults } from '../../shared/recap/RecapParts.tsx';
import { ShareButton, ShareResult } from '../../shared/share/Share.tsx';
import { todayInParis } from '../../shared/today.ts';
import type { HomeRecap } from './home.ts';

/** Combien de joueurs se voient d'abord dans chaque liste du récap. */
const SHOWN_PLAYERS = 5;

/** Le récap de la dernière publication, à partager (maquette : `hub`, « Dernière édition »). */
export function LastRecap({
  recap,
  mvpTier,
  today,
}: {
  readonly recap: HomeRecap;
  /** Le palier du MVP dans la saison active ; null s'il n'y a pas de note. */
  readonly mvpTier: Tier | null;
  readonly today: string;
}) {
  const { t } = useI18n();
  const writeDate = useDateText(today);
  const url = recapUrl(recap.publicationId);
  const share = useCopy(url);
  const date = writeDate(todayInParis(new Date(recap.publishedAt)), {
    day: 'numeric',
    month: 'long',
  });

  return (
    <section className="home-recap" aria-label={t('home.recap')}>
      <Block>
        <div className="home-recap-head">
          <div>
            <p className="recap-label">{t('home.recap.date', { date })}</p>
            <h2>{recap.editionName}</h2>
          </div>
          <div className="home-recap-actions">
            <ShareButton onClick={share.copy} />
            <Link to={`/event/${recap.editionId}`}>{t('recap.details')}</Link>
          </div>
        </div>
        <ShareResult url={url} result={share.result} />
        <div className="home-recap-columns">
          <RecapResults
            recap={recap}
            final={recap.final}
            mvpDetails={{ tier: mvpTier, role: recap.eventMvpRole }}
          />
          <RecapPlayers recap={recap} level={3} shown={SHOWN_PLAYERS} />
        </div>
      </Block>
    </section>
  );
}
