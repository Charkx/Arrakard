import { RATING_FORMULA, TIER_RANGES, type TierRange } from '@arrakis/backend/domain';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import './how-it-works.css';

/**
 * « Comment ça marche » : la boucle du site en cinq étapes (maquette :
 * `comment`). Elle décrit la formule réelle (écart E4) : ses nombres et les
 * notes des paliers viennent du domaine, jamais des textes.
 */
export function HowItWorksPage() {
  const { t } = useI18n();
  usePageTitle(t('how.title'));
  const { floor, highest, shares, fullReliabilityGames } = RATING_FORMULA;

  return (
    <div className="how-page">
      <header>
        <h1 className="page-title">{t('how.title')}</h1>
        <p className="how-intro">{t('how.intro')}</p>
      </header>
      <ol className="how-steps">
        <Step number={1} title={t('how.play.title')}>
          <p>{t('how.play.text')}</p>
        </Step>
        <Step number={2} title={t('how.rating.title')}>
          <p>{t('how.rating.text', { floor, highest })}</p>
          <p>{t('how.rating.role', { games: fullReliabilityGames, why: t('why.title') })}</p>
        </Step>
        <Step number={3} title={t('how.tiers.title')}>
          <p>{t('how.tiers.text')}</p>
          <ul className="how-tiers">
            {TIER_RANGES.map((range) => (
              <li key={range.tier}>
                <TierLabel tier={range.tier} />
                <span className="how-tier-range">{written(range)}</span>
                <span className="how-tier-unlocks">{t(`how.tiers.${range.tier}`)}</span>
              </li>
            ))}
          </ul>
        </Step>
        <Step number={4} title={t('how.season.title')}>
          <p>{t('how.season.text')}</p>
        </Step>
        <Step number={5} title={t('how.formula.title')}>
          <p>
            {t('how.formula.text', {
              impact: percent(shares.impact),
              consistency: percent(shares.consistency),
              clutch: percent(shares.clutch),
            })}
          </p>
          <p>{t('how.formula.patchNotes')}</p>
          <Link className="how-link" to="/patch-notes">
            {t('patch.title')}
          </Link>
        </Step>
      </ol>
    </div>
  );
}

function Step({
  number,
  title,
  children,
}: {
  readonly number: number;
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <li>
      <Block>
        <div className="how-step">
          {/* La liste numérote déjà les étapes pour un lecteur d'écran. */}
          <span className="how-number" aria-hidden="true">
            {number}
          </span>
          <div>
            <h2>{title}</h2>
            {children}
          </div>
        </div>
      </Block>
    </li>
  );
}

/** Les notes d'un palier, comme on les écrit : « < 70 », « 70–79 », « 90+ ». Une note est entière. */
function written({ from, below }: TierRange): string {
  if (from === null) return `< ${String(below)}`;
  if (below === null) return `${String(from)}+`;
  return `${String(from)}–${String(below - 1)}`;
}

const percent = (share: number) => Math.round(share * 100);
