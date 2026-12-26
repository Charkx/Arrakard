import { useState, type SyntheticEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { isTeamColor, type Division } from '@arrakis/backend/domain';
import { useAdminSource } from '../../data/DataContext.tsx';
import type { AdminSource } from '../../data/admin-source.ts';
import { useLostFocus } from '../../shared/focus.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { SUGGESTED_TEAM_COLOR } from '../../shared/identity/team-colors.ts';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { Confirmation, useFocusReturn } from './Confirmation.tsx';
import { listedOr } from './listed.ts';
import {
  ROSTER_STATUSES,
  rosterOf,
  type AdminTeam,
  type RosterMember,
  type RosterPlayer,
  type Rosters,
  type RosterStatus,
} from './teams.ts';
import { useAdminData } from './useAdminData.ts';
import { useCommand } from './useCommand.ts';

const readRosters = (admin: AdminSource) => admin.rosters();

/** Les équipes et leurs rosters : créer, renommer, modifier, transférer, archiver, restaurer (cas d'usage A4, ADR 0033 et 0068). */
export function TeamsPage() {
  const { t } = useI18n();
  const { state, reload, reread } = useAdminData(readRosters);
  usePageTitle(t('admin.teams.title'));
  // Une équipe archivée ou restaurée emporte son bouton : le clavier repart de la liste.
  const list = useLostFocus<HTMLDivElement>(
    state.status === 'ready' ? state.data.teams.length : undefined,
  );

  if (state.status === 'refused') return <Navigate to="/login" replace />;

  return (
    <LoadArea
      className="admin-page"
      status={state.status}
      error={t('admin.teams.error')}
      onRetry={reload}
      rereadFailed={reread === 'failed'}
      header={
        <>
          <Link className="admin-back" to="/admin">
            {t('admin.back')}
          </Link>
          <h1 className="page-title">{t('admin.teams.title')}</h1>
        </>
      }
    >
      {state.status === 'ready' && (
        <>
          <CreateTeamPanel onChanged={reload} />
          {state.data.teams.length > 0 && (
            <RenameTeamPanel teams={state.data.teams} onChanged={reload} />
          )}
          <TransferPanel rosters={state.data} onChanged={reload} />
          <div ref={list} className="admin-teams">
            {state.data.teams.length === 0 ? (
              <p>{t('admin.teams.empty')}</p>
            ) : (
              state.data.teams.map((team) => (
                <TeamCard
                  key={team.id}
                  team={team}
                  players={rosterOf(team.id, state.data.players)}
                  onChanged={reload}
                />
              ))
            )}
          </div>
          {state.data.archivedTeams.length > 0 && (
            <ArchivedTeamsPanel teams={state.data.archivedTeams} onChanged={reload} />
          )}
        </>
      )}
    </LoadArea>
  );
}

function CreateTeamPanel({ onChanged }: { readonly onChanged: () => void }) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [tag, setTag] = useState('');
  const [name, setName] = useState('');
  const [divisions, setDivisions] = useState<readonly Division[]>([]);
  const { busy, failure, send } = useCommand(onChanged);

  const create = (event: SyntheticEvent) => {
    event.preventDefault();
    send(
      () => admin.createTeam(tag, name, divisions),
      () => {
        setTag('');
        setName('');
        setDivisions([]);
      },
    );
  };

  return (
    <section className="admin-panel" aria-label={t('admin.teams.create')}>
      <h2 className="admin-season-title">{t('admin.teams.create')}</h2>
      <div className="admin-panel-body">
        <form className="admin-form" onSubmit={create}>
          <label>
            {t('admin.teams.tag')}
            <input
              value={tag}
              required
              pattern="[A-Za-z]{2,4}"
              maxLength={4}
              onChange={(e) => {
                setTag(e.target.value.toUpperCase());
              }}
            />
          </label>
          <label>
            {t('admin.teams.name')}
            <input
              value={name}
              required
              maxLength={80}
              onChange={(e) => {
                setName(e.target.value);
              }}
            />
          </label>
          <DivisionChecks divisions={divisions} onChange={setDivisions} />
          <button type="submit" className="auth-button" aria-disabled={busy}>
            {t('admin.teams.createButton')}
          </button>
        </form>
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      </div>
    </section>
  );
}

/** Le renommage que l'admin relit avant de l'envoyer. */
interface RenameQuestion {
  readonly teamId: string;
  readonly from: string;
  readonly tag: string;
  readonly name: string;
}

function RenameTeamPanel({
  teams,
  onChanged,
}: {
  readonly teams: readonly AdminTeam[];
  readonly onChanged: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [chosen, setChosen] = useState('');
  /** Ce que l'admin a tapé ; `null` laisse voir la valeur actuelle de l'équipe. */
  const [typedTag, setTag] = useState<string | null>(null);
  const [typedName, setName] = useState<string | null>(null);
  const [question, setQuestion] = useState<RenameQuestion | null>(null);
  const { ref: renameButton, giveBack } = useFocusReturn();
  const { busy, failure, send, clearFailure } = useCommand(onChanged);
  const teamId = listedOr(
    chosen,
    teams.map((team) => team.id),
  );
  const team = teams.find(({ id }) => id === teamId);
  const tag = typedTag ?? team?.tag ?? '';
  const name = typedName ?? team?.name ?? '';
  const changed = tag !== team?.tag || name.trim() !== team.name;

  const choose = (id: string) => {
    setChosen(id);
    setTag(null);
    setName(null);
  };
  const ask = (event: SyntheticEvent) => {
    event.preventDefault();
    if (team === undefined || !changed) return;
    // Renommée, elle change de place dans la liste : sans ce choix, le menu passerait à la nouvelle première.
    setChosen(team.id);
    setQuestion({
      teamId: team.id,
      from: `${team.tag} · ${team.name}`,
      tag,
      name: name.trim(),
    });
  };
  /** Le formulaire revient, et le focus à son bouton. */
  const close = () => {
    giveBack();
    clearFailure();
    setQuestion(null);
  };

  return (
    <section className="admin-panel" aria-label={t('admin.teams.rename')}>
      <h2 className="admin-season-title">{t('admin.teams.rename')}</h2>
      <div className="admin-panel-body">
        {question !== null ? (
          <Confirmation
            confirmLabel={t('admin.teams.renameYes')}
            busy={busy}
            onConfirm={() => {
              send(
                () => admin.renameTeam(question.teamId, question.tag, question.name),
                () => {
                  choose(question.teamId);
                  close();
                },
              );
            }}
            onCancel={close}
          >
            <p>
              {t('admin.teams.renameConfirm', {
                from: question.from,
                to: `${question.tag} · ${question.name}`,
              })}
            </p>
          </Confirmation>
        ) : (
          <form className="admin-form" onSubmit={ask}>
            <label>
              {t('admin.teams.renamed')}
              <select
                value={teamId}
                onChange={(e) => {
                  choose(e.target.value);
                }}
              >
                {teams.map(({ id, tag, name }) => (
                  <option key={id} value={id}>
                    {`${tag} · ${name}`}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('admin.teams.newName')}
              <input
                value={name}
                required
                maxLength={80}
                onChange={(e) => {
                  setName(e.target.value);
                }}
              />
            </label>
            <label>
              {t('admin.teams.newTag')}
              <input
                value={tag}
                required
                pattern="[A-Za-z]{2,4}"
                maxLength={4}
                onChange={(e) => {
                  setTag(e.target.value.toUpperCase());
                }}
              />
            </label>
            <button
              ref={renameButton}
              type="submit"
              className="auth-button"
              aria-disabled={!changed}
            >
              {t('admin.teams.renameButton')}
            </button>
          </form>
        )}
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      </div>
    </section>
  );
}

const DIVISIONS: readonly Division[] = ['div1', 'div2'];

/** Les divisions d'une équipe, à cocher. Elles se suivent toujours dans le même ordre. */
function DivisionChecks({
  divisions,
  onChange,
}: {
  readonly divisions: readonly Division[];
  readonly onChange: (divisions: readonly Division[]) => void;
}) {
  const { t } = useI18n();
  return (
    <fieldset className="admin-checks">
      <legend>{t('admin.teams.divisions')}</legend>
      {DIVISIONS.map((division) => (
        <label key={division}>
          <input
            type="checkbox"
            checked={divisions.includes(division)}
            onChange={(e) => {
              const { checked } = e.target;
              onChange(DIVISIONS.filter((d) => (d === division ? checked : divisions.includes(d))));
            }}
          />
          {t(`lb.division.${division}`)}
        </label>
      ))}
    </fieldset>
  );
}

/** Choisir « sans équipe » dans la liste des destinations. */
const NO_TEAM_CHOSEN = 'none';

function TransferPanel({
  rosters,
  onChanged,
}: {
  readonly rosters: Rosters;
  readonly onChanged: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [chosenPlayer, setPlayerId] = useState('');
  const [chosenTeam, setTeamId] = useState('');
  const [status, setStatus] = useState<RosterStatus>('starter');
  const { busy, failure, send } = useCommand(onChanged);
  const tags = new Map(rosters.teams.map((team) => [team.id, team.tag]));
  const playerId = listedOr(
    chosenPlayer,
    rosters.players.map((p) => p.id),
  );
  const teamId = listedOr(chosenTeam, [...rosters.teams.map((team) => team.id), NO_TEAM_CHOSEN]);

  const transfer = (event: SyntheticEvent) => {
    event.preventDefault();
    send(() =>
      admin.transferPlayer(playerId, teamId === NO_TEAM_CHOSEN ? null : { teamId, status }),
    );
  };

  const label = (player: RosterPlayer) =>
    `${player.nickname} (${
      player.place === null
        ? t('admin.teams.noTeam')
        : `${tags.get(player.place.teamId) ?? ''} · ${t(`roster.${player.place.status}`)}`
    })`;

  return (
    <section className="admin-panel" aria-label={t('admin.teams.transfer')}>
      <h2 className="admin-season-title">{t('admin.teams.transfer')}</h2>
      <div className="admin-panel-body">
        <form className="admin-form" onSubmit={transfer}>
          <label>
            {t('admin.teams.player')}
            <select
              value={playerId}
              required
              onChange={(e) => {
                setPlayerId(e.target.value);
              }}
            >
              {rosters.players.map((player) => (
                <option key={player.id} value={player.id}>
                  {label(player)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('admin.teams.to')}
            <select
              value={teamId}
              onChange={(e) => {
                setTeamId(e.target.value);
              }}
            >
              {rosters.teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {`${team.tag} · ${team.name}`}
                </option>
              ))}
              <option value={NO_TEAM_CHOSEN}>{t('admin.teams.noTeam')}</option>
            </select>
          </label>
          <label>
            {t('admin.teams.status')}
            <select
              value={status}
              disabled={teamId === NO_TEAM_CHOSEN}
              onChange={(e) => {
                setStatus(e.target.value as RosterStatus);
              }}
            >
              {ROSTER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`roster.${s}`)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="auth-button"
            disabled={playerId === ''}
            aria-disabled={busy}
          >
            {t('admin.teams.transferButton')}
          </button>
        </form>
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      </div>
    </section>
  );
}

function TeamCard({
  team,
  players,
  onChanged,
}: {
  readonly team: AdminTeam;
  readonly players: readonly RosterMember[];
  readonly onChanged: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [confirming, setConfirming] = useState(false);
  const { ref: archiveButton, giveBack } = useFocusReturn();
  const { busy, failure, send } = useCommand(onChanged);
  const title = `${team.tag} · ${team.name}`;
  /** Le bouton revient, et le focus avec lui. */
  const close = () => {
    giveBack();
    setConfirming(false);
  };

  return (
    <section className="admin-panel" aria-label={title}>
      <h2 className="admin-season-title">
        {title}
        {team.divisions.map((d) => (
          <span key={d} className="admin-drafts">
            {t(`lb.division.${d}`)}
          </span>
        ))}
      </h2>
      <div className="admin-panel-body">
        {players.length === 0 ? (
          <p>{t('admin.teams.noPlayer')}</p>
        ) : (
          <ul className="admin-roster">
            {players.map((player) => (
              <li key={player.id}>
                <span>{player.nickname}</span>
                <span className="admin-roster-status">{t(`roster.${player.place.status}`)}</span>
              </li>
            ))}
          </ul>
        )}
        <TeamDivisionsForm team={team} onChanged={onChanged} />
        <TeamColorForm team={team} onChanged={onChanged} />
        {confirming ? (
          <Confirmation
            confirmLabel={t('admin.teams.confirmYes')}
            busy={busy}
            onConfirm={() => {
              send(() => admin.archiveTeam(team.id), close);
            }}
            onCancel={close}
          >
            <p>{t('admin.teams.confirm', { team: team.tag })}</p>
          </Confirmation>
        ) : (
          <button
            ref={archiveButton}
            type="button"
            className="auth-button auth-button-secondary admin-archive"
            onClick={() => {
              setConfirming(true);
            }}
          >
            {t('admin.teams.archive')}
          </button>
        )}
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      </div>
    </section>
  );
}

/** Les divisions d'une équipe : la faire monter, descendre, ou n'en garder aucune. */
function TeamDivisionsForm({
  team,
  onChanged,
}: {
  readonly team: AdminTeam;
  readonly onChanged: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  /** Ce que l'admin a coché, ou undefined tant qu'il n'a touché à rien. */
  const [chosen, setChosen] = useState<readonly Division[]>();
  const { busy, failure, send, clearFailure } = useCommand(onChanged);
  const divisions = chosen ?? team.divisions;
  const changed = DIVISIONS.some((d) => divisions.includes(d) !== team.divisions.includes(d));

  return (
    <>
      <form
        className="admin-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (changed) send(() => admin.changeTeamDivisions(team.id, divisions));
        }}
      >
        <DivisionChecks
          divisions={divisions}
          onChange={(next) => {
            clearFailure();
            setChosen(next);
          }}
        />
        <button type="submit" className="auth-button" aria-disabled={busy || !changed}>
          {t('admin.teams.divisionsSave')}
        </button>
      </form>
      {changed && <p className="admin-lead">{t('admin.teams.divisionsEffect')}</p>}
      {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
    </>
  );
}

/** La couleur de l'écu : un aperçu, un choix, et de quoi revenir à l'écu neutre. */
function TeamColorForm({
  team,
  onChanged,
}: {
  readonly team: AdminTeam;
  readonly onChanged: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  /** Ce que l'admin a choisi (null : aucune couleur), ou undefined tant qu'il n'a touché à rien. */
  const [chosen, setChosen] = useState<string | null>();
  const { busy, failure, send, clearFailure } = useCommand(onChanged);
  const color = chosen === undefined ? team.color : chosen;
  const changed = color !== null && color !== team.color;
  // « Retirer » disparaît une fois la couleur retirée : le clavier reprend au sélecteur.
  const picker = useLostFocus<HTMLLabelElement>(team.color === null);
  // La même règle que le serveur, pour le dire avant l'envoi : c'est lui qui décide.
  const unreadable = changed && !isTeamColor(color);

  const change = (next: string | null) => {
    send(() => admin.changeTeamColor(team.id, next));
  };

  return (
    <>
      <form
        className="admin-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (changed && !unreadable) change(color);
        }}
      >
        <span aria-hidden="true">
          <TeamCrest teamTag={team.tag} color={color ?? undefined} />
        </span>
        <label ref={picker}>
          {t('admin.teams.color')}
          <input
            type="color"
            className="admin-color"
            value={color ?? SUGGESTED_TEAM_COLOR}
            onChange={(e) => {
              clearFailure();
              setChosen(e.target.value);
            }}
          />
        </label>
        <button
          type="submit"
          className="auth-button"
          aria-disabled={busy || !changed || unreadable}
        >
          {t('admin.teams.colorSave')}
        </button>
        {team.color !== null && (
          <button
            type="button"
            className="auth-button auth-button-secondary"
            aria-disabled={busy}
            onClick={() => {
              setChosen(null);
              change(null);
            }}
          >
            {t('admin.teams.colorRemove')}
          </button>
        )}
      </form>
      {unreadable && <p role="alert">{t('admin.teams.colorTooDark')}</p>}
      {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
    </>
  );
}

/** Les équipes archivées : on ne peut que les restaurer. */
function ArchivedTeamsPanel({
  teams,
  onChanged,
}: {
  readonly teams: readonly AdminTeam[];
  readonly onChanged: () => void;
}) {
  const { t } = useI18n();
  return (
    <section className="admin-panel" aria-label={t('admin.teams.archived')}>
      <h2 className="admin-season-title">{t('admin.teams.archived')}</h2>
      <div className="admin-panel-body">
        <ul className="admin-roster">
          {teams.map((team) => (
            <ArchivedTeam key={team.id} team={team} onChanged={onChanged} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function ArchivedTeam({
  team,
  onChanged,
}: {
  readonly team: AdminTeam;
  readonly onChanged: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [confirming, setConfirming] = useState(false);
  const { ref: restoreButton, giveBack } = useFocusReturn();
  const { busy, failure, send } = useCommand(onChanged);
  /** Le bouton revient, et le focus avec lui. */
  const close = () => {
    giveBack();
    setConfirming(false);
  };

  return (
    <li className="admin-archived-team">
      <span>{`${team.tag} · ${team.name}`}</span>
      {confirming ? (
        <Confirmation
          confirmLabel={t('admin.teams.restoreYes')}
          busy={busy}
          onConfirm={() => {
            send(() => admin.restoreTeam(team.id), close);
          }}
          onCancel={close}
        >
          <p>{t('admin.teams.restoreConfirm', { team: team.tag })}</p>
        </Confirmation>
      ) : (
        <button
          ref={restoreButton}
          type="button"
          className="auth-button auth-button-secondary"
          aria-label={t('admin.teams.restoreLabel', { team: team.tag })}
          onClick={() => {
            setConfirming(true);
          }}
        >
          {t('admin.teams.restore')}
        </button>
      )}
      {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
    </li>
  );
}
