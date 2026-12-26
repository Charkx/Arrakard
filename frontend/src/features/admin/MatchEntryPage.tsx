import { useCallback, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { isExternal, type MatchEntry } from '@arrakis/backend/domain';
import { useAdminSource } from '../../data/DataContext.tsx';
import type { AdminSource } from '../../data/admin-source.ts';
import { useLostFocus } from '../../shared/focus.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import type { ListedPlayer } from './edition-form.ts';
import { sheetOf, type EditionMatch, type StartingSheet } from './edition-matches.ts';
import { blankMatch, nextMatch } from './match-entry.ts';
import { MatchSheet } from './MatchSheet.tsx';
import { useAdminData } from './useAdminData.ts';
import { useStaleEdition } from './useCommand.ts';

/** Une feuille à saisir : ni durée ni vainqueur. */
const sheetToFill = (match: MatchEntry): StartingSheet => ({ match, clock: '', winner: null });

/** À l'ouverture : les équipes du dernier match (`matches` est rangé par numéro), s'il y en a un. */
function openingMatch({
  matches,
  players,
}: {
  readonly matches: readonly EditionMatch[] | null;
  readonly players: readonly ListedPlayer[];
}): MatchEntry {
  const last = matches?.at(-1);
  return last === undefined ? blankMatch() : nextMatch(sheetOf(last).match, players);
}

/** Une adresse, une saisie : passer à une autre édition n'emporte ni feuille ni message. */
export function MatchEntryPage() {
  const { editionId = '' } = useParams();
  return <EditionMatchEntry key={editionId} editionId={editionId} />;
}

/**
 * Saisir un match à la main, en brouillon (cas d'usage A14, ADR 0037) : les
 * deux côtés face à face, une ligne par rôle (maquette validée le 2026-11-23).
 * Une soirée enchaîne les matchs entre les mêmes joueurs : la feuille s'ouvre avec
 * les équipes du dernier match, le plus grand numéro, publié ou non.
 */
function EditionMatchEntry({ editionId }: { readonly editionId: string }) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const load = useCallback(
    async (source: AdminSource) => {
      const [form, matches] = await Promise.all([
        source.editionForm(editionId),
        // Un confort : sans ces matchs, la saisie reste possible sur une feuille vide.
        source.editionMatches(editionId).catch(() => null),
      ]);
      return { ...form, matches };
    },
    [editionId],
  );
  const { state, reload, reread } = useAdminData(load);
  // Une feuille neuve après chaque match enregistré ; une version périmée
  // relit l'édition sans effacer la feuille, que l'admin renvoie ensuite.
  const [sheet, setSheet] = useState(0);
  // Ce que montre la feuille neuve ; null à l'ouverture : les équipes du dernier match.
  const [next, setNext] = useState<MatchEntry | null>(null);
  const { stale, saved: editionSaved, changedElsewhere } = useStaleEdition(reload);
  const [recorded, setRecorded] = useState<number | null>(null);
  // La feuille neuve remplace l'ancienne, avec le bouton cliqué.
  const heading = useLostFocus<HTMLHeadingElement>(sheet);
  const edition = state.status === 'ready' ? state.data.edition : null;
  const title =
    edition === null
      ? t('admin.match.titleAlone')
      : t('admin.match.title', { edition: edition.name });
  usePageTitle(title);

  if (state.status === 'refused') return <Navigate to="/login" replace />;
  const startSheet = (match: MatchEntry) => {
    setNext(match);
    setSheet((n) => n + 1);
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
          <h1 ref={heading} className="page-title">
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
            {next === null && !stale && state.data.matches === null && (
              <p role="status">{t('admin.match.lastMatchUnread')}</p>
            )}
            <MatchSheet
              key={sheet}
              players={state.data.players}
              start={sheetToFill(next ?? openingMatch(state.data))}
              submitLabel={t('admin.match.save')}
              save={async (match) => ({
                match,
                matchNumber: await admin.recordMatch(editionId, edition.version, match),
              })}
              onSaved={({ match, matchNumber }) => {
                setRecorded(matchNumber);
                startSheet(nextMatch(match, state.data.players));
                editionSaved();
              }}
              onStale={changedElsewhere}
              onClear={() => {
                startSheet(blankMatch());
              }}
            />
            {/* Hors de la feuille : il reste affiché quand une feuille neuve la remplace. */}
            {recorded !== null && <p role="status">{t('admin.match.saved', { n: recorded })}</p>}
          </>
        ))}
    </LoadArea>
  );
}
