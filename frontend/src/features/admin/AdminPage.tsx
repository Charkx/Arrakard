import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAdminSource, useAuthSource } from '../../data/DataContext.tsx';
import type { ActiveSeason, AdminSource } from '../../data/admin-source.ts';
import type { AuthSource } from '../../data/auth-source.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { Tabs } from '../../shared/layout/Tabs.tsx';
import { todayInParis } from '../../shared/today.ts';
import {
  adminSummary,
  bySeason,
  editionToPublish,
  isFreshAdmin,
  timeSince,
  type AdminEdition,
  type AdminSeasonSection,
  type AdminSummary,
  type DraftMatch,
  type EditionChange,
  type RatingRulesName,
} from './admin.ts';
import { NewEditionPanel } from './EditionFormPage.tsx';
import { Published, PublishTab, type JustPublished } from './PublishTab.tsx';
import { SeasonPanel } from './SeasonPanel.tsx';
import { Summary } from './Summary.tsx';

/** Ce que la page lit pour un admin à jour. */
interface Loaded {
  readonly status: 'ready';
  readonly name: string;
  readonly editions: AdminEdition[];
  readonly activeSeason: ActiveSeason | null;
  readonly rules: RatingRulesName;
  readonly summary: AdminSummary;
  /** La dernière modification de chaque édition en brouillon, si elle en a une. */
  readonly lastChanges: ReadonlyMap<string, EditionChange | null>;
}

/** La page lue, et l'édition que ses onglets montrent. */
type Ready = Loaded & { readonly toPublish: AdminEdition | null };

type NotReady =
  | { readonly status: 'loading' }
  | { readonly status: 'signedOut' }
  /** Connecté, mais pas admin, ou admin à revérifier (ADR 0030). */
  | { readonly status: 'refused'; readonly expired: boolean }
  | { readonly status: 'error' };

type State = NotReady | Ready;

/** Un admin à jour, puis ses éditions ; sinon, un refus (ADR 0030). */
async function loadAdmin(auth: AuthSource, admin: AdminSource): Promise<NotReady | Loaded> {
  const user = await auth.currentUser();
  if (user === null) return { status: 'signedOut' };
  // Le garde `isFreshAdmin` ne dit rien d'un refus : son motif se lit avant.
  const expired = user.role === 'admin' && user.adminExpired;
  if (!isFreshAdmin(user)) return { status: 'refused', expired };
  const [editions, activeSeason, rules] = await Promise.all([
    admin.editions(),
    admin.activeSeason(),
    admin.ratingRules(),
  ]);
  const summary = adminSummary(editions, todayInParis());
  // Le bandeau n'est qu'un avertissement : sans journal lisible, la page s'affiche quand même.
  // Lu d'avance pour chaque brouillon : changer d'édition n'attend rien.
  const lastChanges = new Map(
    await Promise.all(
      summary.drafts.map(
        async ({ editionId }) =>
          [editionId, await admin.lastEditionChange(editionId).catch(() => null)] as const,
      ),
    ),
  );
  return { status: 'ready', name: user.name, editions, activeSeason, rules, summary, lastChanges };
}

/** La page relue garde l'édition affichée tant qu'elle a des brouillons. */
function showing(loaded: NotReady | Loaded, before: State): State {
  if (loaded.status !== 'ready') return loaded;
  const shown = before.status === 'ready' ? before.toPublish : null;
  return {
    ...loaded,
    toPublish: editionToPublish(loaded.summary.drafts, shown?.editionId ?? null),
  };
}

/** L'admin choisit l'édition que les onglets montrent (#150). */
const choosing = (state: State, editionId: string): State =>
  state.status === 'ready'
    ? { ...state, toPublish: editionToPublish(state.summary.drafts, editionId) }
    : state;

/** Une édition publiée n'a plus de brouillon : la page le montre sans attendre sa relecture. */
function withoutDrafts(state: State, publishedId: string): State {
  if (state.status !== 'ready') return state;
  const editions = state.editions.map((e) =>
    e.editionId === publishedId ? { ...e, draftCount: 0 } : e,
  );
  return showing({ ...state, editions, summary: adminSummary(editions, todayInParis()) }, state);
}

type TabId = 'editions' | 'entry' | 'publish';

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
  const auth = useAuthSource();
  const admin = useAdminSource();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [tab, setTab] = useState<TabId>('editions');
  // Une commande réussie recharge la page : le serveur dit ce qui a changé.
  const [version, setVersion] = useState(0);
  const [published, setPublished] = useState<JustPublished | null>(null);
  const [publishing, setPublishing] = useState(false);
  /** Combien de fois l'admin a choisi une édition : chaque choix repart d'un onglet neuf. */
  const [choices, setChoices] = useState(0);

  useEffect(() => {
    let current = true;
    loadAdmin(auth, admin).then(
      (loaded) => {
        if (current) setState((before) => showing(loaded, before));
      },
      () => {
        if (current) setState({ status: 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [auth, admin, version]);

  const lastChange =
    state.status === 'ready' && state.toPublish !== null
      ? (state.lastChanges.get(state.toPublish.editionId) ?? null)
      : null;

  if (state.status === 'signedOut') return <Navigate to="/login" replace />;

  return (
    <section className="admin-page">
      <header>
        <h1 className="page-title">{t('admin.title')}</h1>
        <p className="admin-lead">{t('admin.lead')}</p>
      </header>
      {state.status === 'loading' && <p role="status">{t('common.loading')}</p>}
      {state.status === 'error' && <p role="alert">{t('admin.error')}</p>}
      {/* La publication est faite, même si la page n'a pas pu se relire ensuite. */}
      {state.status === 'error' && published !== null && <Published published={published} />}
      {state.status === 'refused' && <Refused expired={state.expired} />}
      {state.status === 'ready' && (
        <>
          <Summary
            summary={state.summary}
            rules={state.rules}
            toPublish={state.toPublish}
            locked={publishing}
            onChoose={(editionId) => {
              setState((before) => choosing(before, editionId));
              setChoices((n) => n + 1);
            }}
          />
          {lastChange !== null && !lastChange.byMe && <ChangeNotice change={lastChange} />}
          <nav className="admin-links">
            <span className="admin-who">{t('admin.signedInAs', { name: state.name })}</span>
            <Link className="admin-back" to="/admin/teams">
              {t('admin.teams.link')}
            </Link>
            <Link className="admin-back" to="/admin/profiles">
              {t('admin.profiles.nav')}
            </Link>
          </nav>
          <Tabs
            label={t('admin.tabs')}
            tabs={[
              { id: 'editions', label: t('admin.tab.editions') },
              { id: 'entry', label: t('admin.tab.entry') },
              { id: 'publish', label: t('admin.tab.publish') },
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
                onChanged={() => {
                  setVersion((v) => v + 1);
                }}
              />
            )}
            {tab === 'entry' && <EntryTab edition={state.toPublish} />}
            {tab === 'publish' && (
              <PublishTab
                key={choices}
                edition={state.toPublish}
                several={state.summary.drafts.length > 1}
                published={published}
                onSending={setPublishing}
                onPublished={(done) => {
                  setPublished(done);
                  setState((before) => withoutDrafts(before, done.editionId));
                }}
                onStale={() => {
                  setVersion((v) => v + 1);
                }}
              />
            )}
          </Tabs>
        </>
      )}
    </section>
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
  }, [admin, editionId]);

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
      {state.status === 'loading' && <p role="status">{t('common.loading')}</p>}
      {state.status === 'error' && <p role="alert">{t('admin.entry.error')}</p>}
      {state.status === 'ready' && (
        <ul className="admin-drafts-list">
          {state.matches.map((match) => (
            <li key={match.matchNumber} className="admin-draft">
              <span className="admin-draft-phase">{phase(match)}</span>
              <span className="admin-draft-team">
                <TeamCrest teamTag={match.teamA} />
              </span>
              <span className="admin-draft-vs">{t('admin.entry.vs')}</span>
              <span className="admin-draft-team">
                <TeamCrest teamTag={match.teamB} />
              </span>
              <span className="admin-draft-winner">
                <span className="admin-card-label">{t('admin.entry.winner')}</span>
                <strong>{match.winnerTeam}</strong>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="admin-entry-actions">
        <Link className="auth-button" to={`/admin/editions/${editionId}/match`}>
          {t('admin.entry.record')}
        </Link>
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
      <table className="admin-table">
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
