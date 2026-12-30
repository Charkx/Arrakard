import { bannerPatternOf, isLeague, type EditionStatus } from '@arrakis/backend/domain';
import { Link, useSearchParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { EditionBanner } from '../../shared/banner/EditionBanner.tsx';
import { useStartTimeText } from '../../shared/edition-start.ts';
import { useDateText } from '../../shared/i18n/date-text.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { Filters } from '../../shared/layout/Filters.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { todayInParis } from '../../shared/today.ts';
import { winnerLabel } from '../../shared/winner-label.ts';
import { usePageTitle } from '../../shared/page-title.ts';
import { EDITION_FILTERS, editionGroups, type ListedEdition } from './editions.ts';
import './editions.css';

const ALL = 'all';

const loadEditions = (source: DataSource): Promise<readonly ListedEdition[]> =>
  source.loadEditions();

/** La page Événements : toutes les éditions, groupées par statut. */
export function EditionsPage() {
  const { t } = useI18n();
  const loaded = useLoaded(loadEditions, null);
  usePageTitle(t('editions.title'));

  return (
    <LoadArea
      status={loaded.status}
      error={t('editions.error')}
      onRetry={loaded.retry}
      header={
        <header>
          <h1 className="page-title">{t('editions.title')}</h1>
          <p className="editions-intro">{t('editions.intro')}</p>
        </header>
      }
      loading={
        <>
          <EmptyBlock size="row" />
          <EmptyBlock size="large" />
        </>
      }
    >
      {loaded.status === 'ready' && <Editions editions={loaded.data} />}
    </LoadArea>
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
  const writeDate = useDateText(today);
  const startTime = useStartTimeText(today)(edition);
  const about = [startTime, location, subtitle].filter((text) => text !== null).join(' · ');

  return (
    <Link className="editions-row" to={`/event/${editionId}`}>
      <EditionBanner pattern={bannerPatternOf(edition)} size="thumbnail">
        <b>{writeDate(date, { day: 'numeric' })}</b>
        {writeDate(date, { month: 'short' })}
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
  const winner = winnerLabel(edition, t('community.name'));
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
