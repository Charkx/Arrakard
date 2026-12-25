import {
  leagueDivision,
  type EditionType,
  type ScheduledMatchRuling,
} from '@arrakis/backend/domain';
import { useRef, useState } from 'react';
import { useAdminSource } from '../../data/DataContext.tsx';
import { focusArea, useLostFocus } from '../../shared/focus.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { compareScheduled, forfeitOf, useKickoffText } from '../../shared/scheduled-matches.ts';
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

/** Ce qu'une question demande de confirmer, sur un match à venir. */
type Asked = 'cancel' | 'forfeit' | 'undo' | 'delete';

/**
 * Saisir, corriger et supprimer les matchs à venir d'une ligue (cas d'usage A15, ADR 0062), les
 * marquer annulés ou perdus par forfait, et revenir en arrière (ADR 0064).
 */
export function ScheduledMatches({
  editionId,
  version,
  type,
  form: { matches, teams, canRule },
  closedSeason,
  onChanged,
  onStale,
}: {
  readonly editionId: string;
  readonly version: number;
  readonly type: EditionType;
  readonly form: ScheduledForm;
  /** La saison de l'édition est clôturée : on ne peut plus que supprimer, sauf un forfait. */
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
  const [confirming, setConfirming] = useState<{
    readonly scheduledMatchId: string;
    readonly asked: Asked;
  } | null>(null);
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
  const ask = (scheduledMatchId: string, asked: Asked, button: HTMLButtonElement) => {
    opener.current = button;
    clearFailure();
    setDone(null);
    setConfirming({ scheduledMatchId, asked });
  };
  /** Envoie la commande confirmée. Le match ne se corrige plus : sa correction en cours se ferme. */
  const confirm = (scheduledMatchId: string, command: () => Promise<void>, message: string) => {
    send(command, () => {
      setConfirming(null);
      if (correcting === scheduledMatchId) startOver();
      setDone(message);
    });
  };
  const rule = (scheduledMatchId: string, ruling: ScheduledMatchRuling | null) => {
    confirm(
      scheduledMatchId,
      () => admin.ruleScheduledMatch(editionId, version, scheduledMatchId, ruling),
      t(
        ruling === null
          ? 'admin.scheduled.undone'
          : ruling.kind === 'cancelled'
            ? 'admin.scheduled.cancelled'
            : 'admin.scheduled.forfeited',
      ),
    );
  };
  const answer = (scheduledMatchId: string, asked: Asked, forfeitTeamId: string) => {
    if (asked === 'delete') {
      confirm(
        scheduledMatchId,
        () => admin.deleteScheduledMatch(editionId, version, scheduledMatchId),
        t('admin.scheduled.deleted'),
      );
    } else if (asked === 'forfeit') {
      rule(scheduledMatchId, { kind: 'forfeit', teamId: forfeitTeamId });
    } else {
      rule(scheduledMatchId, asked === 'cancel' ? { kind: 'cancelled' } : null);
    }
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel-body">
        <h2 className="admin-import-title" id="admin-scheduled">
          {t('admin.scheduled.title')}
        </h2>
        <p>{t('admin.scheduled.help')}</p>
        {matches.length > 0 && canRule && !closedSeason && <p>{t('admin.scheduled.ruleHelp')}</p>}
        {matches.length > 0 && (
          <ul className="admin-drafts-list" aria-labelledby="admin-scheduled">
            {matches.toSorted(compareScheduled).map((match) => {
              const { scheduledMatchId, matchday, startsAt, played, ruling } = match;
              const [a, b] = match.teams;
              const names = { n: matchday, a: a.name, b: b.name };
              const forfeit = forfeitOf(match);
              const actions: readonly Asked[] = [
                ...(closedSeason || !canRule
                  ? []
                  : ruling === null
                    ? (['cancel', 'forfeit'] as const)
                    : (['undo'] as const)),
                // Un forfait compte au classement d'une saison clôturée : il y reste.
                ...(played || (closedSeason && forfeit !== null) ? [] : (['delete'] as const)),
              ];
              return (
                <li key={scheduledMatchId} className="admin-draft admin-scheduled-row">
                  <span className="admin-draft-phase">
                    {t('edition.matchday.short', { n: matchday })} ·{' '}
                    <time dateTime={startsAt}>{writeKickoff(startsAt)}</time>
                    {played && ` · ${t('admin.scheduled.played')}`}
                    {ruling?.kind === 'cancelled' && ` · ${t('matchup.cancelled')}`}
                    {forfeit !== null &&
                      ` · ${t('admin.scheduled.forfeitOf', { team: forfeit.loser.name })}`}
                  </span>
                  <MatchTeam name={a.name} tag={a.tag} />
                  <span className="admin-draft-vs">{t('admin.entry.vs')}</span>
                  <MatchTeam name={b.name} tag={b.tag} />
                  <span className="admin-match-actions">
                    {!closedSeason && ruling === null && (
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
                    {actions.map((asked) => (
                      <button
                        key={asked}
                        type="button"
                        className="auth-button auth-button-secondary"
                        aria-label={t(`admin.scheduled.${asked}Label`, names)}
                        onClick={(event) => {
                          ask(scheduledMatchId, asked, event.currentTarget);
                        }}
                      >
                        {t(
                          asked === 'delete' ? 'admin.matches.delete' : `admin.scheduled.${asked}`,
                        )}
                      </button>
                    ))}
                  </span>
                  {confirming?.scheduledMatchId === scheduledMatchId && (
                    <Question
                      // Une autre question sur la même ligne repart de zéro, et prend le focus.
                      key={confirming.asked}
                      asked={confirming.asked}
                      match={match}
                      busy={busy}
                      onConfirm={(forfeitTeamId) => {
                        answer(scheduledMatchId, confirming.asked, forfeitTeamId);
                      }}
                      onCancel={() => {
                        setConfirming(null);
                        opener.current?.focus();
                      }}
                    />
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

const QUESTIONS = {
  cancel: ['admin.scheduled.confirmCancel', 'admin.scheduled.cancelYes'],
  forfeit: ['admin.scheduled.confirmForfeit', 'admin.scheduled.forfeitYes'],
  undo: ['admin.scheduled.confirmUndo', 'admin.scheduled.undoYes'],
  delete: ['admin.scheduled.confirmDelete', 'admin.matches.deleteYes'],
} as const;

/** La question d'un geste sur un match à venir ; pour un forfait, quelle équipe est forfait. */
function Question({
  asked,
  match: { matchday, teams, played },
  busy,
  onConfirm,
  onCancel,
}: {
  readonly asked: Asked;
  readonly match: AdminScheduledMatch;
  readonly busy: boolean;
  /** L'équipe forfait ; vide pour les autres questions. */
  readonly onConfirm: (forfeitTeamId: string) => void;
  readonly onCancel: () => void;
}) {
  const { t } = useI18n();
  const [forfeitTeamId, setForfeitTeamId] = useState('');
  const [question, yes] = QUESTIONS[asked];
  return (
    <Confirmation
      confirmLabel={t(yes)}
      busy={busy}
      incomplete={asked === 'forfeit' && forfeitTeamId === ''}
      onConfirm={() => {
        onConfirm(forfeitTeamId);
      }}
      onCancel={onCancel}
    >
      <p>{t(question, { n: matchday, a: teams[0].name, b: teams[1].name })}</p>
      {played && <p>{t('admin.scheduled.playedWarning')}</p>}
      {asked === 'forfeit' && (
        <div className="admin-form">
          <TeamChoice
            label={t('admin.scheduled.forfeitTeam')}
            value={forfeitTeamId}
            options={teams}
            onChange={setForfeitTeamId}
          />
        </div>
      )}
    </Confirmation>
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
  readonly options: readonly { readonly id: string; readonly name: string }[];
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
