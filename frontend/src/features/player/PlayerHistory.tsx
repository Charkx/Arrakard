import { exactKda, mostPlayedChampions } from '@arrakis/backend/domain';
import { useId, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useI18n, useOneDecimal, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { Filters } from '../../shared/layout/Filters.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import {
  filterHistory,
  HISTORY_TYPES,
  historyOf,
  isOfType,
  recordOf,
  type HistoryFilter,
  type HistorySeries,
} from './history.ts';
import { HistoryLine } from './HistoryLine.tsx';
import type { PlayerSeason } from './player.ts';
import './history.css';

const ALL = 'all';
const SERIES_PER_PAGE = 8;
/** En dessous, un bilan de victoires ne veut rien dire (maquette : `joueur-mousse-carriere`). */
const GAMES_FOR_A_RECORD = 5;

const loadHistory = (source: DataSource, playerId: string): Promise<readonly HistorySeries[]> =>
  source.loadPlayerHistory(playerId);

/** La fin de la page d'un joueur : ses parties d'une saison, ou toutes (maquette : `joueur-lanterne-historique`). */
export function PlayerHistory({
  playerId,
  season,
}: {
  readonly playerId: string;
  /** Null : toute sa carrière. */
  readonly season: PlayerSeason | null;
}) {
  const { t } = useI18n();
  const loaded = useLoaded(loadHistory, playerId);
  const titleId = useId();
  const all = loaded.status === 'ready' ? loaded.data : [];
  const history = season === null ? all : historyOf(all, season.seasonId);
  return (
    <section id="history" className="pp-history ak-jump-target" aria-labelledby={titleId}>
      <SectionTitle>
        <span id={titleId}>
          {t('history.title')}
          {season !== null && ` · ${season.name}`}
        </span>
      </SectionTitle>
      <LoadArea
        status={loaded.status}
        error={t('history.error')}
        onRetry={loaded.retry}
        loading={<EmptyBlock size="large" />}
        quiet
      >
        {loaded.status === 'ready' &&
          (history.length === 0 ? (
            <p className="pp-message">{t('history.empty')}</p>
          ) : (
            <History playerId={playerId} history={history} />
          ))}
      </LoadArea>
    </section>
  );
}

function History({
  playerId,
  history,
}: {
  readonly playerId: string;
  readonly history: readonly HistorySeries[];
}) {
  const { t } = useI18n();
  // Les filtres et la page vivent dans l'adresse : Retour et un lien partagé les gardent (ADR 0019).
  const [params, setParams] = useSearchParams();
  const bar = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);

  const types = HISTORY_TYPES.filter((type) => history.some((series) => isOfType(series, type)));
  const champions = mostPlayedChampions(history.flatMap((series) => series.games)).map(
    ({ champion }) => champion,
  );
  const filter: HistoryFilter = {
    type: types.find((type) => type === params.get('type')) ?? null,
    champion: champions.find((champion) => champion === params.get('champion')) ?? null,
  };
  const kept = filterHistory(history, filter);
  const pageCount = Math.max(1, Math.ceil(kept.length / SERIES_PER_PAGE));
  const page = Math.min(Math.max(1, Math.trunc(Number(params.get('page'))) || 1), pageCount);

  /** Change l'adresse ; null retire le paramètre. Les lignes ouvertes se referment. */
  const change = (changes: Readonly<Record<string, string | null>>) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes)) {
      if (value === null) next.delete(name);
      else next.set(name, value);
    }
    setParams(next, { replace: true });
  };

  return (
    <>
      <div ref={bar} className="pp-history-bar">
        <Filters
          label={t('editions.filter')}
          filters={[
            { id: ALL, label: t('history.all') },
            ...types.map((id) => ({ id, label: t(`history.type.${id}`) })),
          ]}
          selected={filter.type ?? ALL}
          onSelect={(id) => {
            change({ type: id === ALL ? null : id, page: null });
          }}
        />
        <label className="pp-history-champion">
          {t('profile.col.champion')}
          <select
            value={filter.champion ?? ''}
            onChange={({ target }) => {
              change({ champion: target.value === '' ? null : target.value, page: null });
            }}
          >
            <option value="">{t('common.all')}</option>
            {champions.map((champion) => (
              <option key={champion}>{champion}</option>
            ))}
          </select>
        </label>
        <Summary history={history} kept={kept} champion={filter.champion} />
      </div>
      {kept.length === 0 ? (
        <p className="pp-message">{t('history.empty.filter')}</p>
      ) : (
        <ol
          ref={list}
          className="pp-history-list"
          aria-label={t('history.list', { n: page, count: pageCount })}
          tabIndex={-1}
        >
          {kept.slice((page - 1) * SERIES_PER_PAGE, page * SERIES_PER_PAGE).map((series) => (
            <li key={series.id}>
              <HistoryLine series={series} playerId={playerId} />
            </li>
          ))}
        </ol>
      )}
      <Pager
        page={page}
        count={pageCount}
        onChange={(next) => {
          change({ page: next === 1 ? null : String(next) });
          // La nouvelle page se lit depuis son début, au clavier aussi.
          list.current?.focus({ preventScroll: true });
          bar.current?.scrollIntoView();
        }}
      />
    </>
  );
}

/** Le bilan des parties affichées. */
function Summary({
  history,
  kept,
  champion,
}: {
  readonly history: readonly HistorySeries[];
  readonly kept: readonly HistorySeries[];
  readonly champion: string | null;
}) {
  const { t } = useI18n();
  const oneDecimal = useOneDecimal();
  const plural = usePluralForm();
  const record = recordOf(kept, champion);
  const { games, wins, losses } = record;
  const showsRecord = recordOf(history, null).games >= GAMES_FOR_A_RECORD;
  return (
    <p className="pp-history-summary" aria-live="polite">
      {games > 0 && (
        <>
          <strong>{t(`history.games.${plural(games)}`, { n: games })}</strong>
          {showsRecord && ` · ${t('history.record', { w: wins, l: losses })}`}
          {' · '}
          <strong>{oneDecimal(exactKda(record))}</strong> {t('series.col.ratio')}
        </>
      )}
    </p>
  );
}

function Pager({
  page,
  count,
  onChange,
}: {
  readonly page: number;
  readonly count: number;
  readonly onChange: (page: number) => void;
}) {
  const { t } = useI18n();
  if (count === 1) return null;
  const goTo = (target: number) => () => {
    onChange(target);
  };
  return (
    <nav className="pp-history-pages" aria-label={t('history.pages')}>
      <button type="button" disabled={page === 1} onClick={goTo(page - 1)}>
        {t('history.previous')}
      </button>
      {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          aria-current={n === page ? 'page' : undefined}
          onClick={goTo(n)}
        >
          {n}
        </button>
      ))}
      <button type="button" disabled={page === count} onClick={goTo(page + 1)}>
        {t('history.next')}
      </button>
    </nav>
  );
}
