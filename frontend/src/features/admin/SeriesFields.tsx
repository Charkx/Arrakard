import {
  BEST_OFS,
  defaultBestOf,
  isLeague,
  ROUNDS,
  type BestOf,
  type EditionType,
  type Matchup,
  type Round,
  type SeriesFact,
} from '@arrakis/backend/domain';
import { useI18n, type Translate } from '../../shared/i18n/i18n.tsx';
import {
  formatOf,
  canOpenAnother,
  joinedSeries,
  seriesAt,
  type SeriesContext,
  type SeriesDraft,
} from './match-series.ts';

/** La valeur de la liste « Tour » pour un match sans série. */
const OUTSIDE = 'none';

/** Où se joue une série hors de la phase finale, selon l'édition. */
const outOfFinals = (t: Translate, type: EditionType): string =>
  t(
    isLeague(type)
      ? 'admin.series.league'
      : type === 'lan'
        ? 'admin.series.pools'
        : 'admin.series.before',
  );

/** La place d'une série, en mots : son tour, ou sa journée. */
export const placeText = (
  t: Translate,
  type: EditionType,
  { round, matchday }: Pick<SeriesFact, 'round' | 'matchday'>,
): string =>
  round !== null
    ? t(`series.round.${round}`)
    : matchday !== null
      ? t('edition.matchday', { n: matchday })
      : outOfFinals(t, type);

/** Le tour, la journée (en ligue, hors phase finale) et le format d'une série. */
export function PlaceFields({
  type,
  place,
  bestOf,
  onChange,
  canLeave = false,
  outside = false,
}: {
  readonly type: EditionType;
  readonly place: Pick<SeriesFact, 'round' | 'matchday'>;
  /** Null : il ne se choisit pas ici. */
  readonly bestOf: BestOf | null;
  readonly onChange: (change: Partial<Omit<SeriesDraft, 'opensAnother'>>) => void;
  /** Le match peut n'avoir aucune série. */
  readonly canLeave?: boolean;
  readonly outside?: boolean;
}) {
  const { t } = useI18n();
  return (
    <>
      <label>
        {t('admin.series.round')}
        <select
          value={outside ? OUTSIDE : (place.round ?? '')}
          onChange={(e) => {
            const { value } = e.target;
            if (value === OUTSIDE) {
              onChange({ outside: true });
              return;
            }
            const round = value === '' ? null : (value as Round);
            // Une série de la phase finale n'a pas de journée. Le format suit le nouveau tour.
            onChange({
              outside: false,
              round,
              bestOf: null,
              ...(round !== null && { matchday: null }),
            });
          }}
        >
          {canLeave && <option value={OUTSIDE}>{t('admin.series.none')}</option>}
          <option value="">{outOfFinals(t, type)}</option>
          {ROUNDS.map((round) => (
            <option key={round} value={round}>
              {t(`series.round.${round}`)}
            </option>
          ))}
        </select>
      </label>
      {!outside && isLeague(type) && place.round === null && (
        <label>
          {t('admin.scheduled.matchday')}
          <input
            type="number"
            min={1}
            max={99}
            step={1}
            value={place.matchday ?? ''}
            onChange={(e) => {
              onChange({ matchday: e.target.value === '' ? null : Number(e.target.value) });
            }}
          />
        </label>
      )}
      {!outside && bestOf !== null && (
        <label>
          {t('admin.series.format')}
          <select
            value={bestOf}
            onChange={(e) => {
              const chosen = BEST_OFS.find((format) => format === Number(e.target.value));
              // Le format du tour ne s'envoie pas : c'est le serveur qui le connaît.
              const usual = chosen === defaultBestOf(type, place.round);
              onChange({ bestOf: chosen === undefined || usual ? null : chosen });
            }}
          >
            {BEST_OFS.map((format) => (
              <option key={format} value={format}>
                {t('series.bestOf', { n: format })}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

/**
 * La série d'un match sur sa feuille (ADR 0074). L'admin dit le tour ou la journée ; la page
 * retrouve la série que cette affiche y a déjà, et le dit avant l'envoi.
 */
export function SeriesFields({
  edition,
  draft,
  teams,
  canLeave,
  onChange,
}: {
  readonly edition: SeriesContext;
  readonly draft: SeriesDraft;
  readonly teams: Matchup;
  readonly canLeave: boolean;
  readonly onChange: (draft: SeriesDraft) => void;
}) {
  const { t } = useI18n();
  const found = draft.outside ? null : seriesAt(edition, draft, teams);
  const joined = joinedSeries(edition, draft, teams);
  const bestOf = formatOf(edition, draft, joined);
  const news = () => {
    if (draft.outside) return t('admin.series.outside');
    if (joined === null) {
      // Sans les deux équipes, on ne sait pas encore si leur série existe.
      return teams.some((team) => team.trim() === '') ? '' : t('admin.series.new');
    }
    if (joined.series.id === edition.corrected?.series?.id)
      return t('admin.series.same', { format: bestOf });
    const [a, b] = joined.teams;
    return t(joined.isWon ? 'admin.series.won' : 'admin.series.joined', {
      a,
      b,
      score: joined.wins.join('–'),
      format: bestOf,
      n: joined.matchNumbers.length + 1,
    });
  };
  return (
    <fieldset className="admin-series">
      <legend>{t('admin.series.title')}</legend>
      <div className="admin-form">
        <PlaceFields
          type={edition.type}
          place={draft}
          outside={draft.outside}
          canLeave={canLeave}
          bestOf={joined === null ? bestOf : null}
          onChange={(change) => {
            onChange({ ...draft, ...change });
          }}
        />
        {found !== null && canOpenAnother(draft) && (
          <label className="admin-check">
            <input
              type="checkbox"
              checked={draft.opensAnother}
              onChange={(e) => {
                onChange({ ...draft, opensAnother: e.target.checked });
              }}
            />
            {t('admin.series.apart')}
          </label>
        )}
      </div>
      <p aria-live="polite">{news()}</p>
      {!draft.outside && draft.round === 'grandFinal' && <p>{t('admin.series.finalHelp')}</p>}
    </fieldset>
  );
}
