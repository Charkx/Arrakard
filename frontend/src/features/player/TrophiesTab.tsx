import {
  BADGE_KINDS,
  BADGE_RARITIES,
  badgeRarity,
  collectBadges,
  type BadgeKind,
  type CollectedBadge,
} from '@arrakis/backend/domain';
import { Link } from 'react-router-dom';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyState } from '../../shared/layout/EmptyState.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import type { BadgeWinView } from './player.ts';

/** Les éditions montrées sous un badge ; les plus anciennes sont repliées. */
const SHOWN_WINS = 3;

/** L'onglet Trophées : les badges du joueur, d'où ils viennent, et comment gagner les autres. */
export function TrophiesTab({
  badges,
}: {
  /** Undefined : ils n'ont pas pu être lus, ce qui n'est pas « aucun badge ». */
  readonly badges: readonly BadgeWinView[] | undefined;
}) {
  const { t } = useI18n();
  const plural = usePluralForm();
  if (badges === undefined) {
    return (
      <Block>
        <p className="pp-message">{t('trophies.unavailable')}</p>
      </Block>
    );
  }
  if (badges.length === 0) {
    return (
      <div className="pp-panel">
        <EmptyState title={t('trophies.empty')}>{t('trophies.empty.message')}</EmptyState>
        <section aria-label={t('trophies.all')}>
          <SectionTitle>{t('trophies.all')}</SectionTitle>
          <Block>
            <HowToWin kinds={BADGE_KINDS} />
          </Block>
        </section>
      </div>
    );
  }

  const collected = collectBadges(badges);
  const missing = BADGE_KINDS.filter((kind) => !collected.some((badge) => badge.kind === kind));
  return (
    <div className="pp-panel">
      <p className="pp-message">{t('trophies.night')}</p>
      {BADGE_RARITIES.map((rarity) => {
        const own = collected.filter(({ kind }) => badgeRarity(kind) === rarity);
        if (own.length === 0) return null;
        return (
          <section key={rarity} aria-label={t(`rarity.${rarity}`)}>
            <SectionTitle>{t(`rarity.${rarity}`)}</SectionTitle>
            <Block>
              <ul className="pp-badges">
                {own.map((badge) => (
                  <li key={badge.kind}>
                    <Badge badge={badge} />
                  </li>
                ))}
              </ul>
            </Block>
          </section>
        );
      })}
      {missing.length > 0 && (
        <Block>
          <details className="pp-fold">
            <summary>
              {t(`trophies.missing.${plural(missing.length)}`, { n: missing.length })}
            </summary>
            <HowToWin kinds={missing} />
          </details>
        </Block>
      )}
    </div>
  );
}

function Badge({ badge }: { readonly badge: CollectedBadge<BadgeWinView> }) {
  const { t } = useI18n();
  const plural = usePluralForm();
  const { kind, count, wins } = badge;
  const name = t(`badge.${kind}`);
  const older = wins.slice(SHOWN_WINS);
  return (
    <>
      <h3 className="pp-badge-name">
        {name}
        {count > 1 && <span className="pp-badge-count"> ×{count}</span>}
      </h3>
      <p className="pp-message">{t(`badge.${kind}.how`)}</p>
      <Origins label={t('trophies.origin', { name })} wins={wins.slice(0, SHOWN_WINS)} />
      {older.length > 0 && (
        <details className="pp-fold">
          <summary>{t(`trophies.older.${plural(older.length)}`, { n: older.length })}</summary>
          <Origins label={t('trophies.origin.older', { name })} wins={older} />
        </details>
      )}
    </>
  );
}

/** D'où vient un badge : ses éditions, leur date, et combien de fois dans la même. */
function Origins({
  label,
  wins,
}: {
  readonly label: string;
  readonly wins: readonly BadgeWinView[];
}) {
  const { language } = useI18n();
  const dates = new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return (
    <ul className="pp-origins" aria-label={label}>
      {wins.map((win) => (
        <li key={win.editionId} className="pp-edition-head">
          <Link to={`/event/${win.editionId}`}>{win.editionName}</Link>{' '}
          <span>
            {dates.format(new Date(`${win.editionDate}T00:00:00Z`))}
            {win.count > 1 && ` · ×${String(win.count)}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Des badges à gagner : leur nom, et ce qu'il faut faire. */
function HowToWin({ kinds }: { readonly kinds: readonly BadgeKind[] }) {
  const { t } = useI18n();
  return (
    <>
      <p className="pp-message">{t('trophies.night')}</p>
      <dl className="pp-how">
        {kinds.map((kind) => (
          <div key={kind}>
            <dt>{t(`badge.${kind}`)}</dt>
            <dd>{t(`badge.${kind}.how`)}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
