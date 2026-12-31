import {
  BADGE_KINDS,
  badgeRarity,
  collectBadges,
  type BadgeKind,
  type CollectedBadge,
} from '@arrakis/backend/domain';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { BadgeIcon } from '../../shared/identity/BadgeIcon.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyState } from '../../shared/layout/EmptyState.tsx';
import { ModuleTitle, SectionTitle } from '../../shared/layout/Titles.tsx';
import type { BadgeWinView, PlayerSeason } from './player.ts';

/** Les éditions montrées sous un badge ; les plus anciennes sont repliées. */
const SHOWN_WINS = 3;

/** Les badges à gagner montrés en gris avant d'ouvrir leur liste. */
const SHOWN_MISSING = 9;

interface TrophiesProps {
  /** Undefined : ils n'ont pas pu être lus, ce qui n'est pas « aucun badge ». */
  readonly badges: readonly BadgeWinView[] | undefined;
  /** Null : toute sa carrière, la seule à dire ce qu'il lui reste à gagner. */
  readonly season: PlayerSeason | null;
}

/** « Trophées » : les badges du joueur, d'où ils viennent, et ceux qu'il reste à gagner. */
export function TrophiesSection(props: TrophiesProps) {
  const { t } = useI18n();
  const titleId = useId();
  return (
    <section className="pp-trophies" aria-labelledby={titleId}>
      <SectionTitle>
        <span id={titleId}>{t('trophies.title')}</span>
      </SectionTitle>
      <Trophies {...props} />
    </section>
  );
}

function Trophies({ badges: all, season }: TrophiesProps) {
  const { t } = useI18n();
  const plural = usePluralForm();
  const badges = all?.filter((win) => season === null || win.seasonId === season.seasonId);
  // Qui a une note dans une saison y a au moins « Présent » : sans aucun badge, c'est que la base
  // en ligne ne dit pas encore leur saison (ADR 0078).
  if (badges === undefined || (season !== null && badges.length === 0)) {
    return (
      <Block>
        <p className="pp-message">{t('trophies.unavailable')}</p>
      </Block>
    );
  }

  const collected = collectBadges(badges);
  const missing = BADGE_KINDS.filter((kind) => !collected.some((badge) => badge.kind === kind));
  const title = t('trophies.count', { n: collected.length, total: BADGE_KINDS.length });
  return (
    <div className="pp-trophies-blocks">
      {collected.length === 0 ? (
        <>
          <h3 className="sr-only">{title}</h3>
          <EmptyState title={t('trophies.empty')}>{t('trophies.empty.message')}</EmptyState>
        </>
      ) : (
        <>
          <Block>
            <ModuleTitle>{title}</ModuleTitle>
            <ul className="pp-badges" aria-label={t('trophies.list')}>
              {collected.map(({ kind, count }) => (
                <li key={kind} title={t(`rarity.${badgeRarity(kind)}`)}>
                  <BadgeIcon kind={kind} />
                  <b>{t(`badge.${kind}`)}</b>
                  <span className="sr-only"> {t(`rarity.${badgeRarity(kind)}`)}</span>
                  <small>
                    {t(`trophies.times.${count === 1 ? 'one' : 'other'}`, { n: count })}
                  </small>
                </li>
              ))}
            </ul>
          </Block>
          <Block>
            <details className="pp-more">
              <Summary title={t('trophies.origins')} hint={t('trophies.origins.hint')} />
              <ul className="pp-how">
                {collected.map((badge) => (
                  <li key={badge.kind}>
                    <BadgeIcon kind={badge.kind} />
                    <div>
                      <Rule kind={badge.kind} />
                      <History badge={badge} />
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          </Block>
        </>
      )}
      {season === null && missing.length > 0 && (
        <Block>
          {/* Sans aucun badge, la liste est ce qu'il y a de plus utile : elle est déjà ouverte. */}
          <details className="pp-more" open={collected.length === 0}>
            <Summary
              title={t(`trophies.missing.${plural(missing.length)}`, { n: missing.length })}
              hint={t('trophies.missing.hint')}
            >
              <span className="pp-more-icons">
                {missing.slice(0, SHOWN_MISSING).map((kind) => (
                  <BadgeIcon key={kind} kind={kind} missing />
                ))}
              </span>
            </Summary>
            <ul className="pp-how">
              {missing.map((kind) => (
                <li key={kind}>
                  <BadgeIcon kind={kind} missing />
                  <div>
                    <Rule kind={kind} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="pp-message">{t('trophies.night')}</p>
          </details>
        </Block>
      )}
    </div>
  );
}

function Summary({
  title,
  hint,
  children,
}: {
  readonly title: string;
  readonly hint: string;
  readonly children?: ReactNode;
}) {
  return (
    <summary>
      <span className="pp-more-title">
        <b>{title}</b>
        <small>{hint}</small>
      </span>
      {children}
    </summary>
  );
}

/** Un badge, sa rareté, et ce qu'il faut faire pour le gagner. */
function Rule({ kind }: { readonly kind: BadgeKind }) {
  const { t } = useI18n();
  const rarity = badgeRarity(kind);
  return (
    <>
      <h3>
        {t(`badge.${kind}`)}{' '}
        <span className={`pp-rarity ak-rarity--${rarity}`}>{t(`rarity.${rarity}`)}</span>
      </h3>
      <p>{t(`badge.${kind}.how`)}</p>
    </>
  );
}

/** Les éditions d'où vient un badge, les plus anciennes repliées. */
function History({ badge: { kind, wins } }: { readonly badge: CollectedBadge<BadgeWinView> }) {
  const { t } = useI18n();
  const plural = usePluralForm();
  const name = t(`badge.${kind}`);
  const older = wins.slice(SHOWN_WINS);
  return (
    <>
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
