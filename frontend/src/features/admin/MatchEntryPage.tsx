import { useCallback, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { isExternal } from '@arrakis/backend/domain';
import { useAdminSource } from '../../data/DataContext.tsx';
import type { AdminSource } from '../../data/admin-source.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import type { StartingSheet } from './edition-matches.ts';
import { blankMatch } from './match-entry.ts';
import { MatchSheet } from './MatchSheet.tsx';
import { useAdminData } from './useAdminData.ts';
import { useStaleEdition } from './useCommand.ts';

const blankSheet = (): StartingSheet => ({ match: blankMatch(), clock: '', winner: null });

/**
 * Saisir un match à la main, en brouillon (cas d'usage A14, ADR 0037) : les
 * deux côtés face à face, une ligne par rôle (maquette validée le 2026-11-23).
 */
export function MatchEntryPage() {
  const { t } = useI18n();
  const admin = useAdminSource();
  const { editionId = '' } = useParams();
  const load = useCallback((admin: AdminSource) => admin.editionForm(editionId), [editionId]);
  const { state, reload, reread } = useAdminData(load);
  // Une feuille neuve après chaque match enregistré ; une version périmée
  // relit l'édition sans effacer la feuille, que l'admin renvoie ensuite.
  const [sheet, setSheet] = useState(0);
  const { stale, saved: editionSaved, changedElsewhere } = useStaleEdition(reload);
  const [recorded, setRecorded] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const edition = state.status === 'ready' ? state.data.edition : null;
  const title =
    edition === null
      ? t('admin.match.titleAlone')
      : t('admin.match.title', { edition: edition.name });
  usePageTitle(title);

  if (state.status === 'refused') return <Navigate to="/login" replace />;
  const saved = (matchNumber: number) => {
    setRecorded(matchNumber);
    setSheet((n) => n + 1);
    // La feuille neuve remplace l'ancienne, avec le bouton cliqué.
    heading.current?.focus({ preventScroll: true });
    editionSaved();
  };

  return (
    <LoadArea
      className="admin-page"
      status={state.status}
      error={t('admin.edition.error')}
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
      {state.status === 'ready' &&
        (edition === null ? (
          <p role="alert">{t('admin.edition.notFound')}</p>
        ) : isExternal(edition.type) ? (
          <p role="alert">{t('admin.match.external')}</p>
        ) : (
          <>
            {stale && reread === 'none' && <p role="status">{t('admin.staleVersion')}</p>}
            <MatchSheet
              key={sheet}
              players={state.data.players}
              start={blankSheet()}
              submitLabel={t('admin.match.save')}
              save={(match) => admin.recordMatch(editionId, edition.version, match)}
              onSaved={saved}
              onStale={changedElsewhere}
            />
            {/* Hors de la feuille : il reste affiché quand une feuille neuve la remplace. */}
            {recorded !== null && <p role="status">{t('admin.match.saved', { n: recorded })}</p>}
          </>
        ))}
    </LoadArea>
  );
}
