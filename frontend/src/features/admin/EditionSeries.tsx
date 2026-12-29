import { defaultBestOf, type EditionType, type TeamFact } from '@arrakis/backend/domain';
import { useRef, useState } from 'react';
import { useAdminSource } from '../../data/DataContext.tsx';
import { useLostFocus } from '../../shared/focus.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { EditionMatch } from './edition-matches.ts';
import { recordedSeries, type RecordedSeries, type SeriesDraft } from './match-series.ts';
import { PlaceFields, placeText } from './SeriesFields.tsx';
import { useCommand } from './useCommand.ts';
import { useSeriesFailure } from './useSeriesFailure.ts';

type Correction = Pick<SeriesDraft, 'round' | 'matchday' | 'bestOf'>;

/**
 * Les séries saisies d'une édition : l'admin change le tour, la journée ou le format de l'une
 * d'elles, pour toutes ses manches (ADR 0074).
 */
export function EditionSeries({
  editionId,
  version,
  type,
  teams,
  matches,
  onChanged,
  onStale,
}: {
  readonly editionId: string;
  readonly version: number;
  readonly type: EditionType;
  readonly teams: readonly TeamFact[];
  readonly matches: readonly EditionMatch[];
  readonly onChanged: () => void;
  readonly onStale: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const explainingRefusals = useSeriesFailure();
  const [correcting, setCorrecting] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  // Le formulaire disparaît avec le bouton cliqué : le focus va au message qui dit le résultat.
  const doneText = useLostFocus<HTMLParagraphElement>(done);
  const { busy, failure, send, clearFailure } = useCommand(onChanged, () => {
    setCorrecting(null);
    onStale();
  });
  const all = recordedSeries({ type, teams, matches });
  if (all.length === 0) return null;

  const save = (seriesId: string, { bestOf, ...place }: Correction) => {
    send(
      () =>
        explainingRefusals(() =>
          admin.correctSeries(editionId, version, seriesId, {
            ...place,
            ...(bestOf !== null && { bestOf }),
          }),
        ),
      () => {
        setCorrecting(null);
        setDone(t('admin.series.corrected'));
      },
    );
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel-body">
        <h2 className="admin-import-title" id="admin-series">
          {t('admin.series.list')}
        </h2>
        <p>{t('admin.series.help')}</p>
        <ul className="admin-drafts-list" aria-labelledby="admin-series">
          {all.map((one) => {
            const { series, wins, matchNumbers } = one;
            const [a, b] = one.teams;
            return (
              <li key={series.id} className="admin-draft admin-series-row">
                <span className="admin-draft-phase">
                  {placeText(t, type, series)} · {t('series.bestOf', { n: series.bestOf })}
                </span>
                <span className="admin-series-score">
                  {a} <strong>{wins.join('–')}</strong> {b}
                  <span className="admin-draft-phase">
                    {' '}
                    · {matchNumbers.map((n) => t('admin.entry.match', { n })).join(', ')}
                  </span>
                </span>
                <button
                  type="button"
                  className="auth-button auth-button-secondary"
                  aria-label={t('admin.series.changeLabel', {
                    place: placeText(t, type, series),
                    a,
                    b,
                  })}
                  aria-expanded={correcting === series.id}
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    clearFailure();
                    setDone(null);
                    setCorrecting(correcting === series.id ? null : series.id);
                  }}
                >
                  {t('admin.series.change')}
                </button>
                {correcting === series.id && (
                  <SeriesForm
                    type={type}
                    recorded={one}
                    busy={busy}
                    onSave={(correction) => {
                      save(series.id, correction);
                    }}
                    onCancel={() => {
                      setCorrecting(null);
                      opener.current?.focus();
                    }}
                  />
                )}
              </li>
            );
          })}
        </ul>
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
        {done !== null && (
          <p ref={doneText} role="status">
            {done}
          </p>
        )}
      </div>
    </div>
  );
}

function SeriesForm({
  type,
  recorded: { series },
  busy,
  onSave,
  onCancel,
}: {
  readonly type: EditionType;
  readonly recorded: RecordedSeries;
  readonly busy: boolean;
  readonly onSave: (correction: Correction) => void;
  readonly onCancel: () => void;
}) {
  const { t } = useI18n();
  const usual = defaultBestOf(type, series.round);
  const [draft, setDraft] = useState<Correction>({
    round: series.round,
    matchday: series.matchday,
    bestOf: series.bestOf === usual ? null : series.bestOf,
  });
  return (
    <form
      className="admin-form admin-series-form"
      aria-label={t('admin.series.change')}
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}
    >
      <PlaceFields
        type={type}
        place={draft}
        bestOf={draft.bestOf ?? defaultBestOf(type, draft.round)}
        onChange={({ round, matchday, bestOf }) => {
          setDraft((before) => ({
            round: round === undefined ? before.round : round,
            matchday: matchday === undefined ? before.matchday : matchday,
            bestOf: bestOf === undefined ? before.bestOf : bestOf,
          }));
        }}
      />
      <button type="submit" className="auth-button" aria-disabled={busy}>
        {t('admin.series.save')}
      </button>
      <button
        type="button"
        className="auth-button auth-button-secondary"
        aria-disabled={busy}
        onClick={() => {
          if (!busy) onCancel();
        }}
      >
        {t('admin.cancel')}
      </button>
    </form>
  );
}
