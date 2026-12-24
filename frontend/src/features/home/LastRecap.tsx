import type { Tier } from '@arrakis/backend/domain';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDateText } from '../../shared/i18n/date-text.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { recapUrl } from '../../shared/recap/recap.ts';
import { RecapResults, RecapRisers } from '../../shared/recap/RecapParts.tsx';
import { todayInParis } from '../../shared/today.ts';
import type { HomeRecap } from './home.ts';

/** Le reste se lit sur la page du récap. */
const MAX_RISERS = 5;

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
  const share = useShare(recapUrl(recap.publicationId));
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
            <button type="button" className="home-share" onClick={share.copy}>
              {t('home.recap.share')}
            </button>
            <Link to={`/event/${recap.editionId}`}>{t('recap.details')}</Link>
          </div>
        </div>
        <p className="home-share-news" aria-live="polite">
          {share.result?.copied === true && (
            // Un texte neuf à chaque copie : il réapparaît, et un lecteur d'écran le relit.
            <span key={share.result.attempt}>{t('home.recap.copied')}</span>
          )}
        </p>
        {share.result?.copied === false && <LinkToCopy url={share.url} refusal={share.result} />}
        <div className="home-recap-columns">
          <RecapResults
            recap={recap}
            final={recap.final}
            mvpDetails={{ tier: mvpTier, role: recap.eventMvpRole }}
          />
          <RecapRisers risers={recap.risers.slice(0, MAX_RISERS)} level={3} />
        </div>
      </Block>
    </section>
  );
}

/** Le résultat d'un essai de copie : un objet neuf à chaque clic. */
interface CopyResult {
  readonly copied: boolean;
  readonly attempt: number;
}

function useShare(url: string) {
  const [result, setResult] = useState<CopyResult | null>(null);
  const copy = () => {
    void copyText(url).then((copied) => {
      setResult((last) => ({ copied, attempt: (last?.attempt ?? 0) + 1 }));
    });
  };
  return { url, result, copy };
}

/** Un navigateur peut refuser la copie, ou ne pas avoir de presse-papiers (page sans HTTPS). */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Le lien, sélectionné à chaque refus : il ne reste qu'à le copier à la main. */
function LinkToCopy({ url, refusal }: { readonly url: string; readonly refusal: CopyResult }) {
  const { t } = useI18n();
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, [refusal]);

  return (
    <div className="home-share-link">
      <label htmlFor={id}>{t('home.recap.copyFailed')}</label>
      <input ref={field} id={id} type="text" readOnly value={url} />
    </div>
  );
}
