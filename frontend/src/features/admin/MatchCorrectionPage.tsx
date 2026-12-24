import { useCallback, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useAdminSource } from '../../data/DataContext.tsx';
import type { AdminSource } from '../../data/admin-source.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { inClosedSeason } from './edition-form.ts';
import { losesWinner, sheetOf, type MatchChange } from './edition-matches.ts';
import { MatchSheet } from './MatchSheet.tsx';
import { useAdminData } from './useAdminData.ts';
import { useStaleEdition } from './useCommand.ts';

/**
 * Corriger un match, en brouillon ou publié (cas d'usage A2, ADR 0049) : sa
 * feuille s'ouvre déjà remplie, et part entière.
 */
export function MatchCorrectionPage() {
  const { t } = useI18n();
  const admin = useAdminSource();
  const { editionId = '', matchId = '' } = useParams();
  const load = useCallback(
    async (source: AdminSource) => {
      // La version d'abord : si un autre admin enregistre entre les deux lectures,
      // l'envoi est refusé, au lieu d'écraser sa correction.
      const form = await source.editionForm(editionId);
      return { form, matches: await source.editionMatches(editionId) };
    },
    [editionId],
  );
  const { state, reload, reread } = useAdminData(load);
  const { stale, saved, changedElsewhere } = useStaleEdition(reload);
  const [corrected, setCorrected] = useState<MatchChange | null>(null);
  const data = state.status === 'ready' ? state.data : null;
  const edition = data?.form.edition ?? null;
  const match = data?.matches.find((m) => m.matchId === matchId);
  const title =
    edition === null || match === undefined
      ? t('admin.matches.correctTitleAlone')
      : t('admin.matches.correctTitle', { n: match.matchNumber, edition: edition.name });
  usePageTitle(title);
  const heading = useRef<HTMLHeadingElement>(null);

  if (state.status === 'refused') return <Navigate to="/login" replace />;

  return (
    <LoadArea
      className="admin-page"
      status={state.status}
      error={t('admin.matches.error')}
      onRetry={reload}
      rereadFailed={reread === 'failed'}
      header={
        <>
          <Link className="admin-back" to={`/admin/editions/${editionId}`}>
            {t('admin.match.back')}
          </Link>
          <h1 ref={heading} className="page-title" tabIndex={-1}>
            {title}
          </h1>
        </>
      }
    >
      {data !== null && (edition === null || match === undefined) && (
        <p role="alert">{t('admin.matches.notFound')}</p>
      )}
      {data !== null && edition !== null && match !== undefined && (
        <>
          {!match.draft && <p>{t('admin.matches.published')}</p>}
          {!match.draft && inClosedSeason(data.form) && (
            <p role="status">{t('admin.matches.closedSeason')}</p>
          )}
          {stale && reread === 'none' && <p role="status">{t('admin.staleVersion')}</p>}
          {/* Une nouvelle version recharge la feuille : on n'écrase pas celle d'un autre admin. */}
          <MatchSheet
            key={edition.version}
            players={data.form.players}
            start={sheetOf(match)}
            submitLabel={t('admin.matches.saveCorrection')}
            uncheckedFinalWarning={
              losesWinner(data.matches, match) ? t('admin.matches.losesWinner') : undefined
            }
            save={(entry) => {
              setCorrected(null);
              return admin.correctMatch(editionId, edition.version, matchId, entry);
            }}
            onSaved={(change) => {
              setCorrected(change);
              // La feuille relue remplace celle-ci, avec le bouton cliqué.
              heading.current?.focus({ preventScroll: true });
              saved();
            }}
            onStale={changedElsewhere}
          />
          {corrected !== null && (
            <p role="status">
              {t('admin.matches.corrected', { n: match.matchNumber })}
              {corrected.eventMvpRemoved && ` ${t('admin.matches.mvpRemoved')}`}
            </p>
          )}
        </>
      )}
    </LoadArea>
  );
}
