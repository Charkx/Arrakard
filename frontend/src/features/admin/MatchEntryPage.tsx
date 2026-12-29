import { useCallback, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { isExternal, type MatchEntry, type TeamFact } from '@arrakis/backend/domain';
import { useAdminSource } from '../../data/DataContext.tsx';
import type { AdminSource } from '../../data/admin-source.ts';
import { useLostFocus } from '../../shared/focus.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import type { EditionForm } from './edition-form.ts';
import { sheetOf, type EditionMatch, type StartingSheet } from './edition-matches.ts';
import { blankMatch, nextMatch } from './match-entry.ts';
import {
  afterSeries,
  joinedSeries,
  nextGameDraft,
  openingDraft,
  winsSeries,
  type SeriesContext,
  type SeriesDraft,
} from './match-series.ts';
import { MatchSheet } from './MatchSheet.tsx';
import { readSeriesTeams } from './series-teams.ts';
import { useAdminData } from './useAdminData.ts';
import { useStaleEdition } from './useCommand.ts';

/** Une feuille à saisir : ni durée ni vainqueur. */
const sheetToFill = (match: MatchEntry): StartingSheet => ({ match, clock: '', winner: null });

/** Ce que montre une feuille neuve ; `draft` est null dans une édition sans séries. */
interface Opening {
  readonly match: MatchEntry;
  readonly draft: SeriesDraft | null;
}

interface EntryData extends EditionForm {
  readonly matches: readonly EditionMatch[] | null;
  /** Null dans une édition sans séries. */
  readonly teams: readonly TeamFact[] | null;
}

/** Les séries de l'édition ; null si elle n'en a pas. */
const seriesContextOf = ({ edition, matches, teams }: EntryData): SeriesContext | null =>
  edition === null || teams === null
    ? null
    : { type: edition.type, teams, matches: matches ?? [], corrected: null };

/**
 * À l'ouverture : les équipes du dernier match (`matches` est rangé par numéro), et sa série tant
 * qu'elle n'est pas gagnée. Gagnée, elle laisse la place à d'autres équipes.
 */
function openingSheet(data: EntryData): Opening {
  const last = data.matches?.at(-1);
  const series = seriesContextOf(data);
  const match = last === undefined ? blankMatch() : nextMatch(sheetOf(last).match, data.players);
  if (series === null) return { match, draft: null };
  const draft = openingDraft(last);
  const isWon = last?.series !== undefined && joinedSeries(series, draft, match.teams)?.isWon;
  return isWon === true ? { match: blankMatch(), draft: afterSeries(draft) } : { match, draft };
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
 * les équipes du dernier match, le plus grand numéro, publié ou non. Dans une édition en
 * séries, elle propose la manche suivante (ADR 0074).
 */
function EditionMatchEntry({ editionId }: { readonly editionId: string }) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const load = useCallback(
    async (source: AdminSource) => {
      // La version d'abord : une série ouverte entre les deux lectures vaut au pire un refus.
      const form = await source.editionForm(editionId);
      const teams = await readSeriesTeams(source, form);
      const matches = await source.editionMatches(editionId).catch((error: unknown) => {
        // Sans eux, la page ouvrirait une seconde série à une affiche qui en a déjà une.
        if (teams !== null) throw error;
        // Ailleurs, un confort : la saisie reste possible sur une feuille vide.
        return null;
      });
      return { ...form, matches, teams };
    },
    [editionId],
  );
  const { state, reload, reread } = useAdminData(load);
  // Une feuille neuve après chaque match enregistré ; une version périmée
  // relit l'édition sans effacer la feuille, que l'admin renvoie ensuite.
  const [sheet, setSheet] = useState(0);
  // Ce que montre la feuille neuve ; null à l'ouverture : les équipes du dernier match.
  const [next, setNext] = useState<Opening | null>(null);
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
  const startSheet = (opening: Opening) => {
    setNext(opening);
    setSheet((n) => n + 1);
  };

  const series = state.status === 'ready' ? seriesContextOf(state.data) : null;
  const opening = state.status === 'ready' ? (next ?? openingSheet(state.data)) : null;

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
        opening !== null &&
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
              start={sheetToFill(opening.match)}
              series={
                series === null || opening.draft === null
                  ? null
                  : { edition: series, start: opening.draft, canLeave: false }
              }
              submitLabel={t('admin.match.save')}
              save={async ({ series: choice, ...match }, draft) => {
                // À la saisie, « aucune série » ne se propose pas.
                const sent =
                  choice === undefined || choice.kind === 'none'
                    ? match
                    : { ...match, series: choice };
                const matchNumber = await admin.recordMatch(editionId, edition.version, sent);
                return { match, draft, matchNumber };
              }}
              onSaved={({ match, draft, matchNumber }) => {
                setRecorded(matchNumber);
                const following = nextMatch(match, state.data.players);
                const winner = match.teams[match.winner === 'A' ? 0 : 1];
                if (series === null || draft === null) startSheet({ match: following, draft });
                else if (winsSeries(series, draft, match.teams, winner)) {
                  startSheet({ match: blankMatch(), draft: afterSeries(draft) });
                } else startSheet({ match: following, draft: nextGameDraft(draft) });
                editionSaved();
              }}
              onStale={changedElsewhere}
              onClear={() => {
                startSheet({ match: blankMatch(), draft: opening.draft });
              }}
            />
            {/* Hors de la feuille : il reste affiché quand une feuille neuve la remplace. */}
            {recorded !== null && <p role="status">{t('admin.match.saved', { n: recorded })}</p>}
          </>
        ))}
    </LoadArea>
  );
}
