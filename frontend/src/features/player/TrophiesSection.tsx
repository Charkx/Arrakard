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
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { Deck } from './Deck.tsx';
import { Encounters } from './Encounters.tsx';
import {
  encountersIn,
  GAMES_FOR_WINRATE,
  isShortCareer,
  type BadgeWinView,
  type PlayerPageData,
  type PlayerProfile,
  type PlayerSeason,
  type SeasonRanking,
} from './player.ts';

/** Les éditions montrées sous un badge ; les plus anciennes sont repliées. */
const SHOWN_WINS = 3;

/** Les badges à gagner montrés en gris avant d'ouvrir leur liste. */
const SHOWN_MISSING = 9;

/**
 * « Trophées et rencontres » : ses badges, ceux qu'il a croisés le plus, puis d'où viennent ces badges
 * et ceux qu'il reste à gagner.
 */
export function TrophiesSection({
  player,
  profile,
  badges: all,
  selected,
  ranking,
}: {
  readonly player: PlayerPageData;
  /** Son profil dans la saison montrée. */
  readonly profile: PlayerProfile;
  /** Undefined : ils n'ont pas pu être lus, ce qui n'est pas « aucun badge ». */
  readonly badges: readonly BadgeWinView[] | undefined;
  /** La saison choisie ; null : sa carrière, la seule à dire ce qu'il lui reste à gagner. */
  readonly selected: PlayerSeason | null;
  /** Le classement de la saison montrée. */
  readonly ranking: SeasonRanking | undefined;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const won = all?.filter((win) => selected === null || win.seasonId === selected.seasonId);
  // Qui a une note dans une saison y a au moins « Présent » : sans aucun badge, c'est que la base
  // en ligne ne dit pas encore leur saison (ADR 0078).
  const badges = selected !== null && won?.length === 0 ? undefined : won;
  const collected = badges && collectBadges(badges);
  const met = encountersIn(player, profile, selected, ranking);
  const title = t('trophies.title');

  return (
    <section id="trophies" className="pp-trophies ak-jump-target" aria-labelledby={titleId}>
      <SectionTitle>
        <span id={titleId}>{title}</span>
      </SectionTitle>
      <div className="pp-trophies-blocks">
        <Deck
          label={title}
          isFirstWider={!isShortCareer(player)}
          blocks={[
            {
              id: 'badges',
              title:
                collected === undefined
                  ? t('trophies.list')
                  : t('trophies.count', { n: collected.length, total: BADGE_KINDS.length }),
              shortTitle: t('trophies.short'),
              content: <Badges collected={collected} />,
            },
            ...(['teammates', 'opponents'] as const).flatMap((side) => {
              const encounters = met?.[side] ?? [];
              if (encounters.length === 0) return [];
              return {
                id: side,
                title: t(`encounters.${side}`),
                shortTitle: t(`encounters.${side}.short`),
                content: (
                  <Encounters
                    encounters={encounters}
                    withRecord={player.matches.length >= GAMES_FOR_WINRATE}
                    seasonId={selected?.seasonId ?? null}
                  />
                ),
              };
            }),
          ]}
        />
        {collected !== undefined && collected.length > 0 && <BadgeOrigins collected={collected} />}
        {collected !== undefined && selected === null && <MissingBadges collected={collected} />}
      </div>
    </section>
  );
}

type Collected = readonly CollectedBadge<BadgeWinView>[];

/** « Ses trophées » : la grille de ses badges, ou pourquoi elle est vide. */
function Badges({ collected }: { readonly collected: Collected | undefined }) {
  const { t } = useI18n();
  if (collected === undefined) return <p className="pp-message">{t('trophies.unavailable')}</p>;
  if (collected.length === 0) {
    return (
      <>
        <strong>{t('trophies.empty')}</strong>
        <p className="pp-message">{t('trophies.empty.message')}</p>
      </>
    );
  }
  return (
    <ul className="pp-badges" aria-label={t('trophies.list')}>
      {collected.map(({ kind, count }) => (
        <li key={kind} title={t(`rarity.${badgeRarity(kind)}`)}>
          <BadgeIcon kind={kind} />
          <b>{t(`badge.${kind}`)}</b>
          <span className="sr-only"> {t(`rarity.${badgeRarity(kind)}`)}</span>
          <small>{t(`trophies.times.${count === 1 ? 'one' : 'other'}`, { n: count })}</small>
        </li>
      ))}
    </ul>
  );
}

/** « D'où viennent ces badges » : la règle de chacun, et ses éditions. */
function BadgeOrigins({ collected }: { readonly collected: Collected }) {
  const { t } = useI18n();
  return (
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
  );
}

/** Les badges qu'il n'a pas encore, en gris, et leur règle ; rien s'il les a tous. */
function MissingBadges({ collected }: { readonly collected: Collected }) {
  const { t } = useI18n();
  const plural = usePluralForm();
  const missing = BADGE_KINDS.filter((kind) => !collected.some((badge) => badge.kind === kind));
  if (missing.length === 0) return null;
  return (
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
