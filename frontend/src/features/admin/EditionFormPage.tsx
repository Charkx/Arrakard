import { useCallback, useState, type SyntheticEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAdminSource } from '../../data/DataContext.tsx';
import type { AdminSource } from '../../data/admin-source.ts';
import { Button } from '../../shared/components/Button.tsx';
import { useLostFocus } from '../../shared/focus.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { todayInParis } from '../../shared/today.ts';
import {
  BANNER_PATTERNS,
  defaultBannerPattern,
  isExternal,
  isLeague,
  type BannerPattern,
} from '@arrakis/backend/domain';
import { Confirmation, useFocusReturn } from './Confirmation.tsx';
import {
  blankEdition,
  EDITION_TYPES,
  inClosedSeason,
  PRESTIGES,
  toSend,
  type EditionDetails,
  type EditionForm,
} from './edition-form.ts';
import { eventMvpCandidates } from './edition-matches.ts';
import { EditionMatches } from './EditionMatches.tsx';
import { EditionSeries } from './EditionSeries.tsx';
import { EventMvpPanel } from './EventMvpPanel.tsx';
import { registrationFacts } from './registrations.ts';
import { EditionRegistrations } from './EditionRegistrations.tsx';
import { ImportPanel } from './ImportPanel.tsx';
import { ScheduledMatches } from './ScheduledMatches.tsx';
import { readSeriesTeams } from './series-teams.ts';
import { useAdminData } from './useAdminData.ts';
import { useCommand, useStaleEdition } from './useCommand.ts';

/** Créer une édition (`/admin/editions/new`) ou la modifier (cas d'usage A3, ADR 0035). */
export function EditionFormPage() {
  const { t } = useI18n();
  const { editionId = null } = useParams();
  const load = useCallback(
    async (admin: AdminSource) => {
      // La version d'abord, comme pour corriger un match : au pire, un refus.
      const form = await admin.editionForm(editionId);
      // Une liste illisible n'empêche pas de modifier l'édition : null, et la page le dit.
      const matches =
        editionId === null ? [] : await admin.editionMatches(editionId).catch(() => null);
      // Les matchs à venir d'une ligue ; null hors d'une ligue, ou si la base ne les connaît pas.
      const scheduled =
        editionId !== null && form.edition !== null && isLeague(form.edition.type)
          ? await admin.scheduledMatches(editionId).catch(() => 'failed' as const)
          : null;
      const teams = await readSeriesTeams(admin, form);
      return { form, matches, scheduled, teams };
    },
    [editionId],
  );
  const { state, reload, reread } = useAdminData(load);
  const { stale, saved, changedElsewhere } = useStaleEdition(reload);

  const creating = editionId === null;
  const title = t(creating ? 'admin.edition.new' : 'admin.edition.edit');
  usePageTitle(title);
  // Le formulaire relu en remplace un autre, avec le bouton cliqué.
  const heading = useLostFocus<HTMLHeadingElement>(
    state.status === 'ready' ? state.data.form.edition?.version : undefined,
  );

  if (state.status === 'refused') return <Navigate to="/login" replace />;
  const candidates =
    state.status === 'ready'
      ? eventMvpCandidates(
          state.data.matches ?? [],
          state.data.form.players,
          state.data.form.edition?.eventMvpPlayerId ?? null,
        )
      : [];

  return (
    <LoadArea
      className="admin-page"
      status={state.status}
      error={t('admin.edition.error')}
      onRetry={reload}
      rereadFailed={reread === 'failed'}
      header={
        <>
          <Link className="admin-back" to={creating ? '/admin' : `/admin?edition=${editionId}`}>
            {t('admin.back')}
          </Link>
          <h1 ref={heading} className="page-title">
            {title}
          </h1>
        </>
      }
      loading={<EmptyBlock size="large" />}
    >
      {state.status === 'ready' &&
        (!creating && state.data.form.edition === null ? (
          <p role="alert">{t('admin.edition.notFound')}</p>
        ) : (
          // Une nouvelle version recharge le formulaire avec ce que le serveur a gardé.
          <>
            {stale && reread === 'none' && <p role="status">{t('admin.staleVersion')}</p>}
            <EditionFields
              key={state.data.form.edition?.version ?? 0}
              editionId={editionId}
              form={state.data.form}
              onSaved={saved}
              onStale={changedElsewhere}
            />
            {editionId !== null && state.data.form.edition !== null && (
              <EditionRegistrations
                editionId={editionId}
                capacity={state.data.form.edition.capacity}
                facts={
                  // Sans les matchs, on ne sait pas si des résultats sont publiés.
                  state.data.matches === null
                    ? null
                    : registrationFacts(
                        state.data.form.edition,
                        inClosedSeason(state.data.form),
                        state.data.matches,
                      )
                }
              />
            )}
            {state.data.matches === null && <p role="alert">{t('admin.matches.error')}</p>}
            {editionId !== null && state.data.form.edition !== null && candidates.length > 0 && (
              <EventMvpPanel
                key={editionId}
                editionId={editionId}
                version={state.data.form.edition.version}
                type={state.data.form.edition.type}
                eventMvpPlayerId={state.data.form.edition.eventMvpPlayerId}
                candidates={candidates}
                closedSeason={inClosedSeason(state.data.form)}
                onChanged={saved}
                onStale={changedElsewhere}
              />
            )}
            {editionId !== null &&
              state.data.form.edition !== null &&
              state.data.teams !== null &&
              state.data.matches !== null && (
                <EditionSeries
                  key={`series-${editionId}`}
                  editionId={editionId}
                  version={state.data.form.edition.version}
                  type={state.data.form.edition.type}
                  teams={state.data.teams}
                  matches={state.data.matches}
                  onChanged={saved}
                  onStale={changedElsewhere}
                />
              )}
            {editionId !== null && state.data.form.edition !== null && (
              <EditionMatches
                type={state.data.form.edition.type}
                editionId={editionId}
                version={state.data.form.edition.version}
                teams={state.data.teams ?? []}
                matches={state.data.matches ?? []}
                closedSeason={inClosedSeason(state.data.form)}
                onDeleted={saved}
                onStale={changedElsewhere}
              />
            )}
            {state.data.scheduled === 'failed' && <p role="alert">{t('admin.scheduled.error')}</p>}
            {editionId !== null &&
              state.data.form.edition !== null &&
              state.data.scheduled !== null &&
              state.data.scheduled !== 'failed' && (
                <ScheduledMatches
                  key={`a-venir-${editionId}`}
                  editionId={editionId}
                  version={state.data.form.edition.version}
                  type={state.data.form.edition.type}
                  form={state.data.scheduled}
                  closedSeason={inClosedSeason(state.data.form)}
                  onChanged={saved}
                  onStale={changedElsewhere}
                />
              )}
            {/* Hors du formulaire : il garde son message quand la nouvelle version le recharge. */}
            {editionId !== null &&
              state.data.form.edition !== null &&
              !isExternal(state.data.form.edition.type) && (
                <ImportPanel
                  editionId={editionId}
                  version={state.data.form.edition.version}
                  type={state.data.form.edition.type}
                  onImported={saved}
                  onStale={changedElsewhere}
                />
              )}
          </>
        ))}
    </LoadArea>
  );
}

const loadBlankForm = (admin: AdminSource) => admin.editionForm(null);

/** Le formulaire de création seul, que l'onglet Événements de l'espace admin montre (#104). */
export function NewEditionPanel() {
  const { t } = useI18n();
  const { state, reload } = useAdminData(loadBlankForm);
  return (
    <LoadArea
      part
      status={state.status === 'refused' ? 'error' : state.status}
      error={t('admin.edition.error')}
      onRetry={reload}
    >
      {state.status === 'ready' && (
        <EditionFields editionId={null} form={state.data} onSaved={() => undefined} />
      )}
    </LoadArea>
  );
}

function EditionFields({
  editionId,
  form,
  onSaved,
  onStale,
}: {
  readonly editionId: string | null;
  readonly form: EditionForm;
  readonly onSaved: () => void;
  readonly onStale?: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const navigate = useNavigate();
  const [details, setDetails] = useState<EditionDetails>(() => {
    if (form.edition === null) return blankEdition(todayInParis(), form);
    const { version: _read, closedAt: _closed, eventMvpPlayerId: _mvp, ...saved } = form.edition;
    return saved;
  });
  const [search, setSearch] = useState('');
  const [confirming, setConfirming] = useState<'close' | 'archive' | null>(null);
  const { ref: closeButton, giveBack: backToClose } = useFocusReturn();
  const { ref: archiveButton, giveBack: backToArchive } = useFocusReturn();
  const { busy, failure, send } = useCommand(onSaved, onStale);
  const set = (change: Partial<EditionDetails>) => {
    setDetails((current) => ({ ...current, ...change }));
  };
  const text = (value: string) => (value === '' ? null : value);
  const version = form.edition?.version;
  const closedAt = form.edition?.closedAt ?? null;

  const save = (event: SyntheticEvent) => {
    event.preventDefault();
    if (editionId === null || version === undefined) {
      send(async () => {
        const created = await admin.createEdition(toSend(details));
        void navigate(`/admin/editions/${created}`, { replace: true });
      });
    } else {
      send(() => admin.updateEdition(editionId, version, toSend(details)));
    }
  };

  const external = isExternal(details.type);
  const needle = search.trim().toLowerCase();
  const shown = form.players.filter(
    (p) =>
      details.participantIds.includes(p.id) ||
      (needle !== '' && p.nickname.toLowerCase().includes(needle)),
  );

  return (
    <div className="admin-panel">
      <div className="admin-panel-body">
        <form className="admin-form admin-edition-form" onSubmit={save}>
          <label>
            {t('admin.edition.name')}
            <input
              value={details.name}
              required
              maxLength={80}
              onChange={(e) => {
                set({ name: e.target.value });
              }}
            />
          </label>
          <label>
            {t('admin.edition.subtitle')}
            <input
              value={details.subtitle ?? ''}
              maxLength={80}
              onChange={(e) => {
                set({ subtitle: text(e.target.value) });
              }}
            />
          </label>
          <label>
            {t('admin.col.type')}
            <select
              value={details.type}
              onChange={(e) => {
                set({ type: e.target.value as EditionDetails['type'] });
              }}
            >
              {EDITION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`edition.type.${type}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('admin.col.date')}
            <input
              type="date"
              value={details.date}
              required
              onChange={(e) => {
                set({ date: e.target.value });
              }}
            />
          </label>
          {details.startTime !== undefined && (
            <label>
              {t('admin.edition.startTime')}
              <input
                type="time"
                value={details.startTime ?? ''}
                onChange={(e) => {
                  set({ startTime: text(e.target.value) });
                }}
              />
            </label>
          )}
          <label>
            {t('admin.edition.season')}
            <select
              value={details.seasonId ?? ''}
              onChange={(e) => {
                set({ seasonId: text(e.target.value) });
              }}
            >
              {form.seasons.map((season) => (
                <option key={season.id} value={season.id} disabled={season.status === 'closed'}>
                  {season.name}
                </option>
              ))}
              <option value="">{t('admin.season.none')}</option>
            </select>
          </label>
          <label>
            {t('admin.edition.prestige')}
            <select
              value={details.prestige}
              onChange={(e) => {
                set({ prestige: e.target.value as EditionDetails['prestige'] });
              }}
            >
              {PRESTIGES.map((prestige) => (
                <option key={prestige} value={prestige}>
                  {t(`admin.prestige.${prestige}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('admin.edition.location')}
            <input
              value={details.location ?? ''}
              maxLength={120}
              onChange={(e) => {
                set({ location: text(e.target.value) });
              }}
            />
          </label>
          <label>
            {t('admin.edition.url')}
            <input
              type="url"
              aria-describedby="edition-url-help"
              value={details.url ?? ''}
              onChange={(e) => {
                set({ url: text(e.target.value.trim()) });
              }}
            />
            <small id="edition-url-help">{t('admin.edition.urlHelp')}</small>
          </label>
          <label>
            {t('admin.edition.pattern')}
            <select
              value={details.bannerPattern ?? ''}
              onChange={(e) => {
                set({ bannerPattern: text(e.target.value) as BannerPattern | null });
              }}
            >
              <option value="">
                {t('admin.edition.pattern.default', {
                  pattern: t(`banner.pattern.${defaultBannerPattern(details.type)}`),
                })}
              </option>
              {BANNER_PATTERNS.map((pattern) => (
                <option key={pattern} value={pattern}>
                  {t(`banner.pattern.${pattern}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('admin.edition.capacity')}
            <input
              type="number"
              min={1}
              max={10000}
              step={1}
              value={details.capacity ?? ''}
              onChange={(e) => {
                set({ capacity: e.target.value === '' ? null : Number(e.target.value) });
              }}
            />
          </label>
          <label className="admin-check">
            <input
              type="checkbox"
              checked={details.streamed}
              onChange={(e) => {
                set({ streamed: e.target.checked });
              }}
            />
            {t('admin.edition.streamed')}
          </label>
          <label className="admin-wide">
            {t('admin.edition.description')}
            <textarea
              value={details.description ?? ''}
              maxLength={2000}
              rows={3}
              onChange={(e) => {
                set({ description: text(e.target.value) });
              }}
            />
          </label>
          {external && (
            <fieldset className="admin-wide admin-participants">
              <legend>{t('admin.edition.participants')}</legend>
              <label>
                {t('admin.edition.won')}
                <select
                  value={details.arrakisWon === null ? '' : String(details.arrakisWon)}
                  onChange={(e) => {
                    set({ arrakisWon: e.target.value === '' ? null : e.target.value === 'true' });
                  }}
                >
                  <option value="">{t('admin.edition.won.unknown')}</option>
                  <option value="true">{t('admin.edition.won.yes')}</option>
                  <option value="false">{t('admin.edition.won.no')}</option>
                </select>
              </label>
              <label>
                {t('admin.edition.search')}
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                  }}
                />
              </label>
              {shown.map((player) => (
                <label key={player.id} className="admin-check">
                  <input
                    type="checkbox"
                    checked={details.participantIds.includes(player.id)}
                    onChange={(e) => {
                      set({
                        participantIds: e.target.checked
                          ? [...details.participantIds, player.id]
                          : details.participantIds.filter((id) => id !== player.id),
                      });
                    }}
                  />
                  {player.nickname}
                </label>
              ))}
            </fieldset>
          )}
          <Button type="submit" aria-disabled={busy}>
            {t(editionId === null ? 'admin.edition.create' : 'admin.edition.save')}
          </Button>
        </form>
        {editionId !== null && version !== undefined && (
          <div className="admin-panel-body admin-edition-actions">
            {!isExternal(details.type) && (
              <Link className="admin-back" to={`/admin/editions/${editionId}/match`}>
                {t('admin.match.link')} →
              </Link>
            )}
            {closedAt !== null && (
              <p>{t('admin.edition.closedOn', { date: closedAt.slice(0, 10) })}</p>
            )}
            {confirming === null ? (
              <div className="auth-actions">
                {closedAt === null && (
                  <Button
                    ref={closeButton}
                    variant="quiet"
                    onClick={() => {
                      setConfirming('close');
                    }}
                  >
                    {t('admin.edition.close')}
                  </Button>
                )}
                <Button
                  ref={archiveButton}
                  variant="quiet"
                  onClick={() => {
                    setConfirming('archive');
                  }}
                >
                  {t('admin.edition.archive')}
                </Button>
              </div>
            ) : (
              <Confirmation
                confirmLabel={t(
                  confirming === 'close' ? 'admin.edition.closeYes' : 'admin.edition.archiveYes',
                )}
                busy={busy}
                onConfirm={() => {
                  if (confirming === 'close') {
                    send(
                      () => admin.closeEdition(editionId, version),
                      () => {
                        setConfirming(null);
                      },
                    );
                    return;
                  }
                  send(async () => {
                    await admin.archiveEdition(editionId, version);
                    void navigate('/admin', { replace: true });
                  });
                }}
                onCancel={() => {
                  if (confirming === 'close') backToClose();
                  else backToArchive();
                  setConfirming(null);
                }}
              >
                <p>
                  {t(
                    confirming === 'close'
                      ? 'admin.edition.confirmClose'
                      : 'admin.edition.confirmArchive',
                    { edition: details.name },
                  )}
                </p>
              </Confirmation>
            )}
          </div>
        )}
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      </div>
    </div>
  );
}
