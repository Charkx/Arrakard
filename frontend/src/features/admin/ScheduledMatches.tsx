import { leagueDivision, type EditionType } from '@arrakis/backend/domain';
import { useRef, useState } from 'react';
import { useAdminSource } from '../../data/DataContext.tsx';
import { focusArea, useLostFocus } from '../../shared/focus.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { compareScheduled, useKickoffText } from '../../shared/scheduled-matches.ts';
import { Confirmation } from './Confirmation.tsx';
import { MatchTeam } from './MatchTeam.tsx';
import {
  BLANK_DRAFT,
  draftOf,
  type AdminScheduledMatch,
  type ScheduledDraft,
  type ScheduledForm,
} from './scheduled.ts';
import { useCommand } from './useCommand.ts';

/** Saisir, corriger et supprimer les matchs à venir d'une ligue (cas d'usage A15, ADR 0062). */
export function ScheduledMatches({
  editionId,
  version,
  type,
  form: { matches, teams },
  closedSeason,
  onChanged,
  onStale,
}: {
  readonly editionId: string;
  readonly version: number;
  readonly type: EditionType;
  readonly form: ScheduledForm;
  /** La saison de l'édition est clôturée : on ne peut plus que supprimer. */
  readonly closedSeason: boolean;
  readonly onChanged: () => void;
  readonly onStale: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const writeKickoff = useKickoffText();
  const [draft, setDraft] = useState<ScheduledDraft>(BLANK_DRAFT);
  /** Le match à venir en correction ; null : la saisie en ajoute un. */
  const [correcting, setCorrecting] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const entry = useRef<HTMLFormElement>(null);
  // La question disparaît avec le bouton cliqué : le focus va au message qui dit le résultat.
  const doneText = useLostFocus<HTMLParagraphElement>(done);
  const { busy, failure, send, clearFailure } = useCommand(onChanged, () => {
    setConfirming(null);
    onStale();
  });

  const division = leagueDivision(type);
  const options = teams.filter(
    ({ divisions }) => division !== null && divisions.includes(division),
  );
  // Une équipe archivée ou partie de la division n'est plus dans la liste : il faut en choisir une.
  const listed = (id: string) => (options.some((team) => team.id === id) ? id : '');
  const [teamA, teamB] = draft.teamIds.map(listed) as [string, string];
  const sameTeam = teamA !== '' && teamA === teamB;

  const set = (change: Partial<ScheduledDraft>) => {
    clearFailure();
    setDone(null);
    setDraft((before) => ({ ...before, ...change }));
  };
  const open = (match: AdminScheduledMatch, button: HTMLButtonElement) => {
    opener.current = button;
    setConfirming(null);
    set(draftOf(match));
    setCorrecting(match.scheduledMatchId);
    focusArea(entry.current);
  };
  /** Prêt à en saisir un autre du même soir : seules les équipes sont à choisir. */
  const startOver = () => {
    setCorrecting(null);
    setDraft((before) => ({ ...before, teamIds: BLANK_DRAFT.teamIds }));
  };

  const save = () => {
    const { matchday, date, time } = draft;
    if (matchday === null || sameTeam) return;
    const saved = { matchday, teamIds: [teamA, teamB] as const, date, time };
    setDone(null);
    send(
      () =>
        correcting === null
          ? admin.scheduleMatch(editionId, version, saved)
          : admin.correctScheduledMatch(editionId, version, correcting, saved),
      () => {
        setDone(t(correcting === null ? 'admin.scheduled.added' : 'admin.scheduled.corrected'));
        startOver();
      },
    );
  };
  const remove = ({ scheduledMatchId }: AdminScheduledMatch) => {
    send(
      () => admin.deleteScheduledMatch(editionId, version, scheduledMatchId),
      () => {
        setConfirming(null);
        if (correcting === scheduledMatchId) startOver();
        setDone(t('admin.scheduled.deleted'));
      },
    );
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel-body">
        <h2 className="admin-import-title" id="admin-scheduled">
          {t('admin.scheduled.title')}
        </h2>
        <p>{t('admin.scheduled.help')}</p>
        {matches.length > 0 && (
          <ul className="admin-drafts-list" aria-labelledby="admin-scheduled">
            {matches.toSorted(compareScheduled).map((match) => {
              const { scheduledMatchId, matchday, startsAt, played } = match;
              const [a, b] = match.teams;
              const names = { n: matchday, a: a.name, b: b.name };
              return (
                <li key={scheduledMatchId} className="admin-draft admin-scheduled-row">
                  <span className="admin-draft-phase">
                    {t('edition.matchday.short', { n: matchday })} ·{' '}
                    <time dateTime={startsAt}>{writeKickoff(startsAt)}</time>
                    {played && ` · ${t('admin.scheduled.played')}`}
                  </span>
                  <MatchTeam name={a.name} tag={a.tag} />
                  <span className="admin-draft-vs">{t('admin.entry.vs')}</span>
                  <MatchTeam name={b.name} tag={b.tag} />
                  <span className="admin-match-actions">
                    {!closedSeason && (
                      <button
                        type="button"
                        className="auth-button auth-button-secondary"
                        aria-label={t('admin.scheduled.correctLabel', names)}
                        onClick={(event) => {
                          open(match, event.currentTarget);
                        }}
                      >
                        {t('admin.matches.correct')}
                      </button>
                    )}
                    {!played && (
                      <button
                        type="button"
                        className="auth-button auth-button-secondary"
                        aria-label={t('admin.scheduled.deleteLabel', names)}
                        onClick={(event) => {
                          opener.current = event.currentTarget;
                          setDone(null);
                          setConfirming(scheduledMatchId);
                        }}
                      >
                        {t('admin.matches.delete')}
                      </button>
                    )}
                  </span>
                  {confirming === scheduledMatchId && (
                    <Confirmation
                      confirmLabel={t('admin.matches.deleteYes')}
                      busy={busy}
                      onConfirm={() => {
                        remove(match);
                      }}
                      onCancel={() => {
                        setConfirming(null);
                        opener.current?.focus();
                      }}
                    >
                      <p>{t('admin.scheduled.confirmDelete', names)}</p>
                    </Confirmation>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {closedSeason ? (
          <p>{t('admin.scheduled.closedSeason')}</p>
        ) : options.length < 2 ? (
          <p>{t('admin.scheduled.noTeams')}</p>
        ) : (
          <form
            ref={entry}
            className="admin-form"
            aria-label={t(correcting === null ? 'admin.scheduled.new' : 'admin.scheduled.correct')}
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <label>
              {t('admin.scheduled.matchday')}
              <input
                type="number"
                min={1}
                max={99}
                step={1}
                required
                value={draft.matchday ?? ''}
                onChange={(e) => {
                  set({ matchday: e.target.value === '' ? null : Number(e.target.value) });
                }}
              />
            </label>
            <TeamChoice
              label={t('admin.scheduled.teamA')}
              value={teamA}
              options={options}
              onChange={(id) => {
                set({ teamIds: [id, teamB] });
              }}
            />
            <TeamChoice
              label={t('admin.scheduled.teamB')}
              value={teamB}
              options={options}
              onChange={(id) => {
                set({ teamIds: [teamA, id] });
              }}
            />
            <label>
              {t('admin.scheduled.date')}
              <input
                type="date"
                required
                value={draft.date}
                onChange={(e) => {
                  set({ date: e.target.value });
                }}
              />
            </label>
            <label>
              {t('admin.scheduled.time')}
              <input
                type="time"
                required
                value={draft.time}
                onChange={(e) => {
                  set({ time: e.target.value });
                }}
              />
            </label>
            <button type="submit" className="auth-button" aria-disabled={busy || sameTeam}>
              {t(correcting === null ? 'admin.scheduled.add' : 'admin.matches.saveCorrection')}
            </button>
            {correcting !== null && (
              <button
                type="button"
                className="auth-button auth-button-secondary"
                aria-disabled={busy}
                onClick={() => {
                  if (busy) return;
                  startOver();
                  opener.current?.focus();
                }}
              >
                {t('admin.cancel')}
              </button>
            )}
          </form>
        )}
        {sameTeam && <p role="alert">{t('admin.scheduled.sameTeam')}</p>}
        {done !== null && (
          <p ref={doneText} role="status">
            {done}
          </p>
        )}
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      </div>
    </div>
  );
}

function TeamChoice({
  label,
  value,
  options,
  onChange,
}: {
  readonly label: string;
  readonly value: string;
  readonly options: ScheduledForm['teams'];
  readonly onChange: (teamId: string) => void;
}) {
  const { t } = useI18n();
  return (
    <label>
      {label}
      <select
        required
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      >
        <option value="">{t('admin.scheduled.chooseTeam')}</option>
        {options.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
