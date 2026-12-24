import { bannerPatternOf, isLeague, type EditionStatus } from '@arrakis/backend/domain';
import { Link, useSearchParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { EditionBanner } from '../../shared/banner/EditionBanner.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { Filters } from '../../shared/layout/Filters.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { todayInParis } from '../../shared/today.ts';
import { winnerLabel } from '../../shared/winner-label.ts';
import { EDITION_FILTERS, editionGroups, type ListedEdition } from './editions.ts';
import './editions.css';

const ALL = 'all';

const loadEditions = (source: DataSource): Promise<readonly ListedEdition[]> =>
  source.loadEditions();

/** La page Événements : toutes les éditions, groupées par statut. */
export function EditionsPage() {
  const { t } = useI18n();
  const loaded = useLoaded(loadEditions, null);

  return (
    <div className="editions-page">
      <header>
        <h1 className="page-title">{t('editions.title')}</h1>
        <p className="editions-intro">{t('editions.intro')}</p>
      </header>

      {loaded.status === 'loading' && (
        <p className="empty-state" role="status">
          {t('common.loading')}
        </p>
      )}
      {loaded.status === 'error' && (
        <p className="empty-state" role="alert">
          {t('editions.error')}
        </p>
      )}
      {loaded.status === 'ready' && <Editions editions={loaded.data} />}
    </div>
  );
}

function Editions({ editions }: { readonly editions: readonly ListedEdition[] }) {
  const { t } = useI18n();
  // Le filtre vit dans l'adresse : un lien partagé garde la vue (ADR 0019).
  const [params, setParams] = useSearchParams();
  const filter = EDITION_FILTERS.find((type) => type === params.get('type'));
  // Affiché, jamais enregistré : la règle est celle du domaine (ADR 0013, ADR 0027).
  const today = todayInParis();
  const groups = editionGroups(editions, today, filter);

  return (
    <>
      <div className="editions-toolbar">
        <Filters
          label={t('editions.filter')}
          filters={[
            { id: ALL, label: t('common.all') },
            ...EDITION_FILTERS.map((id) => ({ id, label: t(`editions.filter.${id}`) })),
          ]}
          selected={filter ?? ALL}
          onSelect={(id) => {
            setParams(id === ALL ? {} : { type: id }, { replace: true });
          }}
        />
      </div>

      {groups.length === 0 && (
        <Block>
          <p className="empty-state">
            {t(editions.length === 0 ? 'editions.none' : 'editions.none.filter')}
          </p>
        </Block>
      )}

      {groups.map((group) => (
        <section key={group.status} className="editions-group">
          <SectionTitle action={<span>{group.editions.length}</span>}>
            {t(`editions.group.${group.status}`)}
          </SectionTitle>
          <Block>
            <ul className="editions-list" aria-label={t(`editions.group.${group.status}`)}>
              {group.editions.map((edition) => (
                <li key={edition.editionId}>
                  <EditionRow edition={edition} status={group.status} today={today} />
                </li>
              ))}
            </ul>
          </Block>
        </section>
      ))}
    </>
  );
}

/** Une édition : sa vignette datée, son nom, son résultat, son type. Toute la ligne est le lien. */
function EditionRow({
  edition,
  status,
  today,
}: {
  readonly edition: ListedEdition;
  readonly status: EditionStatus;
  readonly today: string;
}) {
  const { t } = useI18n();
  const { editionId, name, type, date, location, subtitle, streamed } = edition;
  const { day, month } = useShortDate(date, today);
  const about = [location, subtitle].filter((text) => text !== null).join(' · ');

  return (
    <Link className="editions-row" to={`/event/${editionId}`}>
      <EditionBanner pattern={bannerPatternOf(edition)} size="thumbnail">
        <b>{day}</b>
        {month}
      </EditionBanner>
      <span className="editions-row-main">
        <span className="editions-row-name">{name}</span>
        {about !== '' && <span className="editions-row-detail">{about}</span>}
      </span>
      <Result edition={edition} status={status} />
      <span className="editions-row-type">
        {t(`edition.type.${type}`)}
        {streamed && ' · Twitch'}
      </span>
    </Link>
  );
}

/** Où en est une ligue en cours, ou ce qu'a donné une édition terminée ; rien si on ne le sait pas. */
function Result({
  edition,
  status,
}: {
  readonly edition: ListedEdition;
  readonly status: EditionStatus;
}) {
  const { t } = useI18n();
  const { type, lastMatchday, eventMvp } = edition;

  if (status === 'ongoing' && isLeague(type) && lastMatchday !== null) {
    return (
      <span className="editions-row-result editions-row-live">
        {t('edition.matchday', { n: lastMatchday })}
      </span>
    );
  }
  const winner = winnerLabel(edition, t('site.name'));
  if (status !== 'completed' || (winner === null && eventMvp === null)) return null;
  return (
    <span className="editions-row-result">
      {winner !== null && (
        <span className="editions-row-winner">
          <span className="sr-only">{t('editions.winner')}</span> {winner}
        </span>
      )}
      {eventMvp !== null && (
        <span className="editions-row-detail">{t('editions.mvp', { name: eventMvp })}</span>
      )}
    </span>
  );
}

/** Le jour et le mois d'une date, avec l'année quand ce n'est pas l'année en cours. */
function useShortDate(date: string, today: string) {
  const { language } = useI18n();
  const locale = language === 'fr' ? 'fr-FR' : 'en-GB';
  const at = new Date(`${date}T00:00:00Z`);
  const write = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(at);

  return {
    day: write({ day: 'numeric' }),
    month: write({
      month: 'short',
      ...(date.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }),
    }),
  };
}
