import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAdminSource, useAuthSource } from '../../data/DataContext.tsx';
import type { ActiveSeason, AdminSource } from '../../data/admin-source.ts';
import type { AuthSource } from '../../data/auth-source.ts';
import { Button } from '../../shared/components/Button.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { Tabs } from '../../shared/layout/Tabs.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { todayInParis } from '../../shared/today.ts';
import { MatchTeam } from './MatchTeam.tsx';
import {
  adminSummary,
  bySeason,
  editionToPublish,
  isFreshAdmin,
  timeSince,
  type AdminEdition,
  type AdminSeasonSection,
  type DraftMatch,
  type EditionChange,
  type LatestRules,
} from './admin.ts';
import { NewEditionPanel } from './EditionFormPage.tsx';
import { FormulaTab, PublishedNote } from './FormulaTab.tsx';
import { Published, PublishTab, type JustPublished } from './PublishTab.tsx';
import { SeasonPanel } from './SeasonPanel.tsx';
import { Summary } from './Summary.tsx';
import { useFormulaDraft, type JustPublishedNote } from './useFormulaDraft.ts';

type State =
  | { readonly status: 'loading' }
  | { readonly status: 'signedOut' }
  /** Connecté, mais pas admin, ou admin à revérifier (ADR 0030). */
  | { readonly status: 'refused'; readonly expired: boolean }
  | { readonly status: 'error' }
  | {
      readonly status: 'ready';
      readonly name: string;
      readonly editions: AdminEdition[];
      readonly activeSeason: ActiveSeason | null;
      readonly latest: LatestRules;
      /** La dernière modification de chaque édition qui a des brouillons, si elle en a une. */
      readonly lastChanges: ReadonlyMap<string, EditionChange | null>;
    };

/** Un admin à jour, puis ses éditions ; sinon, un refus (ADR 0030). */
async function loadAdmin(auth: AuthSource, admin: AdminSource): Promise<State> {
  const user = await auth.currentUser();
  if (user === null) return { status: 'signedOut' };
  // Le garde `isFreshAdmin` ne dit rien d'un refus : son motif se lit avant.
  const expired = user.role === 'admin' && user.adminExpired;
  if (!isFreshAdmin(user)) return { status: 'refused', expired };
  const [editions, activeSeason, latest] = await Promise.all([
    admin.editions(),
    admin.activeSeason(),
    admin.latestRules(),
  ]);
  // Le bandeau n'est qu'un avertissement : sans journal lisible, la page s'affiche quand même.
  // Lu d'avance pour chaque édition : changer d'édition n'attend rien.
  const lastChanges = new Map(
    await Promise.all(
      editionsWithDraftsOf(editions).map(
        async ({ editionId }) =>
          [editionId, await admin.lastEditionChange(editionId).catch(() => null)] as const,
      ),
    ),
  );
  return { status: 'ready', name: user.name, editions, activeSeason, latest, lastChanges };
}

const editionsWithDraftsOf = (editions: readonly AdminEdition[]) =>
  adminSummary(editions, todayInParis()).editionsWithDrafts;

const withoutDrafts = (state: State, publishedId: string): State =>
  state.status === 'ready'
    ? {
        ...state,
        editions: state.editions.map((e) =>
          e.editionId === publishedId ? { ...e, draftCount: 0 } : e,
        ),
      }
    : state;

/** Sans attendre la relecture : la formule publiée est en vigueur, avec le numéro suivant. */
const withRules = (state: State, { rules }: JustPublishedNote): State =>
  state.status === 'ready'
    ? { ...state, latest: { rules, formulaNumber: state.latest.formulaNumber + 1 } }
    : state;

type TabId = 'editions' | 'entry' | 'publish' | 'formula';

/** Un autre admin a modifié le brouillon à publier : qui, et depuis quand (#113, maquette `admin-saisie`). */
function ChangeNotice({ change }: { readonly change: EditionChange }) {
  const { t, language } = useI18n();
  const since = timeSince(change.changedAt, new Date());
  const ago =
    since === null
      ? t('admin.change.justNow')
      : new Intl.RelativeTimeFormat(language, { style: 'short' }).format(-since.value, since.unit);
  return (
    <p className="admin-notice">
      {t('admin.change.notice', { name: change.adminName ?? t('admin.change.someone'), ago })}
    </p>
  );
}

/** L'espace admin : trois cartes de résumé, puis les onglets (ticket #104, maquette `admin-events`). */
export function AdminPage() {
  const { t } = useI18n();
  usePageTitle(t('admin.title'));
  const auth = useAuthSource();
  const admin = useAdminSource();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [tab, setTab] = useState<TabId>('editions');
  // Une commande réussie recharge la page : le serveur dit ce qui a changé.
  const [version, setVersion] = useState(0);
  const [published, setPublished] = useState<JustPublished | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishedNote, setPublishedNote] = useState<JustPublishedNote | null>(null);
  const [params, setParams] = useSearchParams();
  // L'édition affichée, que l'adresse retient pour le retour d'une autre page (#150).
  const [shownId, setShownId] = useState(params.get('edition'));
  // Chaque choix de l'admin repart d'un onglet neuf. Pas `shownId` : quand la page change
  // d'édition d'elle-même, l'onglet doit garder le message qui dit pourquoi.
  const [choices, setChoices] = useState(0);

  useEffect(() => {
    let current = true;
    loadAdmin(auth, admin).then(
      (loaded) => {
        if (!current) return;
        setState(loaded);
        if (loaded.status !== 'ready') return;
        // Retenue même sans choix : une relecture ne saute pas vers une édition plus récente.
        setShownId(
          (id) => editionToPublish(editionsWithDraftsOf(loaded.editions), id)?.editionId ?? null,
        );
      },
      () => {
        if (current) setState({ status: 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [auth, admin, version]);

  const reload = () => {
    // Après un échec, on revoit le chargement ; sinon, la page reste affichée pendant la relecture.
    setState((before) => (before.status === 'error' ? { status: 'loading' } : before));
    setVersion((v) => v + 1);
  };

  const formulaDraft = useFormulaDraft(
    state.status === 'ready' ? state.latest : null,
    (done) => {
      setPublishedNote(done);
      setState((before) => withRules(before, done));
    },
    reload,
  );

  const summary = adminSummary(state.status === 'ready' ? state.editions : [], todayInParis());
  const toPublish = editionToPublish(summary.editionsWithDrafts, shownId);
  const lastChange =
    state.status === 'ready' && toPublish !== null
      ? (state.lastChanges.get(toPublish.editionId) ?? null)
      : null;

  if (state.status === 'signedOut') return <Navigate to="/login" replace />;

  return (
    <LoadArea
      className="admin-page"
      status={state.status}
      error={t('admin.error')}
      onRetry={reload}
      header={
        <>
          <header>
            <h1 className="page-title">{t('admin.title')}</h1>
            <p className="admin-lead">{t('admin.lead')}</p>
          </header>
          {/* La publication est faite, même si la page n'a pas pu se relire ensuite. */}
          {(state.status === 'error' || state.status === 'loading') && published !== null && (
            <Published published={published} />
          )}
          {(state.status === 'error' || state.status === 'loading') && publishedNote !== null && (
            <PublishedNote published={publishedNote} />
          )}
        </>
      }
      loading={
        <>
          <EmptyBlock size="small" />
          <EmptyBlock size="large" />
        </>
      }
    >
      {state.status === 'refused' && <Refused expired={state.expired} />}
      {state.status === 'ready' && (
        <>
          <Summary
            summary={summary}
            latest={state.latest}
            toPublish={toPublish}
            locked={publishing}
            onChoose={(editionId) => {
              setShownId(editionId);
              setParams({ edition: editionId }, { replace: true });
              setChoices((n) => n + 1);
            }}
          />
          {lastChange !== null && !lastChange.byMe && <ChangeNotice change={lastChange} />}
          <nav className="admin-links" aria-label={t('admin.title')}>
            <span className="admin-who">{t('admin.signedInAs', { name: state.name })}</span>
            <Link className="admin-back" to="/admin/teams">
              {t('admin.teams.link')}
            </Link>
            <Link className="admin-back" to="/admin/profiles">
              {t('admin.profiles.nav')}
            </Link>
            <Link className="admin-back" to="/admin/channels">
              {t('admin.channels.nav')}
            </Link>
          </nav>
          <Tabs
            label={t('admin.tabs')}
            tabs={[
              { id: 'editions', label: t('admin.tab.editions') },
              { id: 'entry', label: t('admin.tab.entry') },
              { id: 'publish', label: t('admin.tab.publish') },
              { id: 'formula', label: t('admin.tab.formula') },
            ]}
            selected={tab}
            onSelect={(id) => {
              setTab(id as TabId);
            }}
          >
            {tab === 'editions' && (
              <EditionsTab
                editions={state.editions}
                activeSeason={state.activeSeason}
                onChanged={reload}
              />
            )}
            {tab === 'entry' && <EntryTab edition={toPublish} />}
            {tab === 'publish' && (
              <PublishTab
                key={choices}
                edition={toPublish}
                several={summary.editionsWithDrafts.length > 1}
                published={published}
                onSending={setPublishing}
                onPublished={(done) => {
                  setPublished(done);
                  // Sans attendre la relecture : l'édition publiée n'a plus de brouillon.
                  setState((before) => withoutDrafts(before, done.editionId));
                  setShownId(null);
                }}
                onReload={reload}
              />
            )}
            {tab === 'formula' && (
              <FormulaTab
                latest={state.latest}
                draft={formulaDraft}
                published={publishedNote}
                onReload={reload}
              />
            )}
          </Tabs>
        </>
      )}
    </LoadArea>
  );
}

function Refused({ expired }: { readonly expired: boolean }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="admin-refused">
      <p>{t(expired ? 'admin.refused.expired' : 'admin.refused')}</p>
      {expired && (
        <Link className="admin-back" to="/login">
          {t('admin.refused.login')}
        </Link>
      )}
    </div>
  );
}

function EditionsTab({
  editions,
  activeSeason,
  onChanged,
}: {
  readonly editions: readonly AdminEdition[];
  readonly activeSeason: ActiveSeason | null;
  readonly onChanged: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="admin-editions">
      <div className="admin-editions-list">
        <SeasonPanel activeSeason={activeSeason} onChanged={onChanged} />
        {editions.length === 0 ? (
          <p>{t('admin.empty')}</p>
        ) : (
          bySeason(editions, todayInParis()).map((section) => (
            <SeasonSection key={section.season?.id ?? 'none'} section={section} />
          ))
        )}
      </div>
      <Block>
        <SectionTitle>{t('admin.edition.new')}</SectionTitle>
        <NewEditionPanel />
      </Block>
    </div>
  );
}

type DraftsState =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | { readonly status: 'ready'; readonly matches: DraftMatch[] };

/** Les matchs en brouillon de l'édition à publier, et où en saisir d'autres (écart E7). */
function EntryTab({ edition }: { readonly edition: AdminEdition | null }) {
  const { t } = useI18n();
  if (edition === null) return <p className="admin-empty">{t('admin.entry.empty')}</p>;
  return <EditionDrafts key={edition.editionId} edition={edition} />;
}

function EditionDrafts({ edition }: { readonly edition: AdminEdition }) {
  const { t, language } = useI18n();
  const admin = useAdminSource();
  const [state, setState] = useState<DraftsState>({ status: 'loading' });
  const [reading, setReading] = useState(0);
  const { editionId } = edition;

  useEffect(() => {
    let current = true;
    admin.draftMatches(editionId).then(
      (matches) => {
        if (current) setState({ status: 'ready', matches });
      },
      () => {
        if (current) setState({ status: 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [admin, editionId, reading]);

  const date = new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(edition.date));
  const phase = (match: DraftMatch) => {
    if (match.isFinal) return t('admin.entry.final');
    if (match.matchday !== null) return t('admin.entry.matchday', { n: match.matchday });
    return t('admin.entry.match', { n: match.matchNumber });
  };

  return (
    <Block>
      <SectionTitle>{t('admin.entry.title', { name: edition.name, date })}</SectionTitle>
      <p className="admin-lead">{t('admin.entry.lead')}</p>
      <LoadArea
        part
        status={state.status}
        error={t('admin.entry.error')}
        onRetry={() => {
          setState({ status: 'loading' });
          setReading((n) => n + 1);
        }}
        loading={<EmptyBlock size="small" />}
      >
        {state.status === 'ready' && (
          <ul className="admin-drafts-list">
            {state.matches.map((match) => (
              <li key={match.matchNumber} className="admin-draft">
                <span className="admin-draft-phase">{phase(match)}</span>
                <MatchTeam name={match.teamA} inhouse={edition.type === 'inhouse'} />
                <span className="admin-draft-vs">{t('admin.entry.vs')}</span>
                <MatchTeam name={match.teamB} inhouse={edition.type === 'inhouse'} />
                <span className="admin-draft-winner">
                  <span className="admin-card-label">{t('admin.entry.winner')}</span>
                  <strong>{match.winnerTeam}</strong>
                </span>
              </li>
            ))}
          </ul>
        )}
      </LoadArea>
      <div className="admin-entry-actions">
        <Button to={`/admin/editions/${editionId}/match`}>{t('admin.entry.record')}</Button>
        <Link className="admin-back" to={`/admin/editions/${editionId}`}>
          {t('admin.entry.import')}
        </Link>
      </div>
    </Block>
  );
}

function SeasonSection({ section }: { readonly section: AdminSeasonSection }) {
  const { t, language } = useI18n();
  const date = new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const { season } = section;
  const title =
    season === null
      ? t('admin.season.none')
      : t(season.status === 'open' ? 'admin.season.open' : 'admin.season.closed', {
          season: season.name,
        });

  return (
    <section className="admin-season" aria-label={title}>
      <h2 className="admin-season-title">{title}</h2>
      <table className="admin-table" aria-label={title}>
        <thead>
          <tr>
            <th scope="col">{t('admin.col.edition')}</th>
            <th scope="col">{t('admin.col.type')}</th>
            <th scope="col">{t('admin.col.date')}</th>
            <th scope="col">{t('admin.col.status')}</th>
          </tr>
        </thead>
        <tbody>
          {section.editions.map((edition) => (
            <tr key={edition.editionId}>
              <td className="admin-edition-name">
                <Link to={`/event/${edition.editionId}`}>{edition.name}</Link>
                <Link className="admin-edit" to={`/admin/editions/${edition.editionId}`}>
                  {t('admin.edition.editLink')}
                </Link>
                {/* Sur téléphone, la colonne Type disparaît : le type passe ici, sous le nom. */}
                <span className="admin-type-under" aria-hidden="true">
                  {t(`edition.type.${edition.type}`)}
                </span>
              </td>
              <td>{t(`edition.type.${edition.type}`)}</td>
              <td>{date.format(new Date(edition.date))}</td>
              <td>
                <span className={`admin-status ${edition.status}`}>
                  {t(`edition.status.${edition.status}`)}
                </span>
                {edition.draftCount > 0 && (
                  <span className="admin-drafts">
                    {edition.draftCount === 1
                      ? t('admin.drafts.one')
                      : t('admin.drafts', { n: edition.draftCount })}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
