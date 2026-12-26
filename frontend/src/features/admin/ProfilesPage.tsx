import { useState, type SyntheticEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAdminSource } from '../../data/DataContext.tsx';
import { CommandFailed, type AdminSource } from '../../data/admin-source.ts';
import { useLostFocus } from '../../shared/focus.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { Confirmation, useFocusReturn } from './Confirmation.tsx';
import { listedOr } from './listed.ts';
import type { AdminProfile } from './profiles.ts';
import { useAdminData } from './useAdminData.ts';
import { useCommand } from './useCommand.ts';

const readProfiles = (admin: AdminSource) => admin.profiles();

/** Les profils : renommer un joueur, fusionner un double, lier une carte à Discord (ADR 0004 et 0034). */
export function ProfilesPage() {
  const { t } = useI18n();
  const { state, reload, reread } = useAdminData(readProfiles);
  usePageTitle(t('admin.profiles.title'));

  if (state.status === 'refused') return <Navigate to="/login" replace />;

  return (
    <LoadArea
      className="admin-page"
      status={state.status}
      error={t('admin.profiles.error')}
      onRetry={reload}
      rereadFailed={reread === 'failed'}
      header={
        <>
          <Link className="admin-back" to="/admin">
            {t('admin.back')}
          </Link>
          <h1 className="page-title">{t('admin.profiles.title')}</h1>
        </>
      }
    >
      {state.status === 'ready' && (
        <>
          <RenamePanel profiles={state.data} onChanged={reload} />
          <MergePanel profiles={state.data} onChanged={reload} />
          <DiscordPanel profiles={state.data} onChanged={reload} />
        </>
      )}
    </LoadArea>
  );
}

/** Une liste déroulante de profils. */
function ProfileSelect({
  label,
  profiles,
  value,
  onChange,
}: {
  readonly label: string;
  readonly profiles: readonly AdminProfile[];
  readonly value: string;
  readonly onChange: (id: string) => void;
}) {
  return (
    <label>
      {label}
      <select
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      >
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nickname}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Un renommage que le serveur retient : un autre joueur est connu sous ce pseudo. */
interface HomonymQuestion {
  readonly playerId: string;
  readonly from: string;
  readonly to: string;
}

function RenamePanel({
  profiles,
  onChanged,
}: {
  readonly profiles: readonly AdminProfile[];
  readonly onChanged: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [chosen, setChosen] = useState('');
  const [nickname, setNickname] = useState('');
  const [question, setQuestion] = useState<HomonymQuestion | null>(null);
  const { ref: renameButton, giveBack } = useFocusReturn();
  const { busy, failure, send, clearFailure } = useCommand(onChanged);
  const playerId = listedOr(
    chosen,
    profiles.map((p) => p.id),
  );

  const rename = (event: SyntheticEvent) => {
    event.preventDefault();
    const from = profiles.find((p) => p.id === playerId)?.nickname ?? '';
    // Renommé, il change de place dans la liste : sans ce choix, le menu passerait au nouveau premier.
    setChosen(playerId);
    send(
      async () => {
        try {
          await admin.renamePlayer(playerId, nickname, false);
          return null;
        } catch (error) {
          // Ce n'est pas un échec : le serveur attend que l'admin accepte l'homonyme.
          if (error instanceof CommandFailed && error.reason === 'homonym') {
            return { playerId, from, to: nickname.trim() };
          }
          throw error;
        }
      },
      (homonym) => {
        setQuestion(homonym);
        if (homonym === null) setNickname('');
      },
    );
  };
  /** Le formulaire revient, et le focus à son bouton. */
  const close = () => {
    giveBack();
    clearFailure();
    setQuestion(null);
  };

  return (
    <section className="admin-panel" aria-label={t('admin.profiles.rename')}>
      <h2 className="admin-season-title">{t('admin.profiles.rename')}</h2>
      <div className="admin-panel-body">
        {question !== null ? (
          <Confirmation
            confirmLabel={t('admin.profiles.homonymYes')}
            busy={busy}
            onConfirm={() => {
              send(
                () => admin.renamePlayer(question.playerId, question.to, true),
                () => {
                  setNickname('');
                  close();
                },
              );
            }}
            onCancel={close}
          >
            <p>{t('admin.profiles.homonym', { from: question.from, to: question.to })}</p>
          </Confirmation>
        ) : (
          <form className="admin-form" onSubmit={rename}>
            <ProfileSelect
              label={t('admin.profiles.renamed')}
              profiles={profiles}
              value={playerId}
              onChange={setChosen}
            />
            <label>
              {t('admin.profiles.newNickname')}
              <input
                value={nickname}
                required
                onChange={(e) => {
                  setNickname(e.target.value);
                }}
              />
            </label>
            <button ref={renameButton} type="submit" className="auth-button" aria-disabled={busy}>
              {t('admin.profiles.renameButton')}
            </button>
          </form>
        )}
        {question === null && <p>{t('admin.profiles.renameEffect')}</p>}
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      </div>
    </section>
  );
}

function MergePanel({
  profiles,
  onChanged,
}: {
  readonly profiles: readonly AdminProfile[];
  readonly onChanged: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [chosenAbsorbed, setAbsorbed] = useState('');
  const [chosenKept, setKept] = useState('');
  const [confirming, setConfirming] = useState(false);
  const { ref: mergeButton, giveBack } = useFocusReturn();
  const { busy, failure, send } = useCommand(onChanged);
  const ids = profiles.map((p) => p.id);
  const absorbedId = listedOr(chosenAbsorbed, ids);
  const keptId = listedOr(chosenKept, ids);
  const nickname = (id: string) => profiles.find((p) => p.id === id)?.nickname ?? '';

  const ask = (event: SyntheticEvent) => {
    event.preventDefault();
    // Le bouton le dit par `aria-disabled` : il garde le focus après une fusion.
    if (absorbedId !== keptId) setConfirming(true);
  };
  /** Le formulaire revient, et le focus à son bouton. */
  const close = () => {
    giveBack();
    setConfirming(false);
  };

  return (
    <section className="admin-panel" aria-label={t('admin.profiles.merge')}>
      <h2 className="admin-season-title">{t('admin.profiles.merge')}</h2>
      <div className="admin-panel-body">
        {confirming ? (
          <Confirmation
            confirmLabel={t('admin.profiles.confirmYes')}
            busy={busy}
            onConfirm={() => {
              send(() => admin.mergePlayers(absorbedId, keptId), close);
            }}
            onCancel={close}
          >
            <p>
              {t('admin.profiles.confirm', {
                absorbed: nickname(absorbedId),
                kept: nickname(keptId),
              })}
            </p>
          </Confirmation>
        ) : (
          <form className="admin-form" onSubmit={ask}>
            <ProfileSelect
              label={t('admin.profiles.absorbed')}
              profiles={profiles}
              value={absorbedId}
              onChange={setAbsorbed}
            />
            <ProfileSelect
              label={t('admin.profiles.kept')}
              profiles={profiles}
              value={keptId}
              onChange={setKept}
            />
            <button
              ref={mergeButton}
              type="submit"
              className="auth-button"
              aria-disabled={absorbedId === keptId}
            >
              {t('admin.profiles.mergeButton')}
            </button>
          </form>
        )}
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      </div>
    </section>
  );
}

function DiscordPanel({
  profiles,
  onChanged,
}: {
  readonly profiles: readonly AdminProfile[];
  readonly onChanged: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [chosen, setChosen] = useState('');
  const [discordUserId, setDiscordUserId] = useState('');
  const { busy, failure, send } = useCommand(onChanged);
  const playerId = listedOr(
    chosen,
    profiles.map((p) => p.id),
  );
  const linked = profiles.find((p) => p.id === playerId)?.discordUserId ?? null;
  // « Délier » disparaît une fois le compte délié.
  const idField = useLostFocus<HTMLInputElement>(linked);

  const link = (event: SyntheticEvent) => {
    event.preventDefault();
    send(
      () => admin.linkDiscordAccount(playerId, discordUserId),
      () => {
        setDiscordUserId('');
      },
    );
  };

  return (
    <section className="admin-panel" aria-label={t('admin.profiles.discord')}>
      <h2 className="admin-season-title">{t('admin.profiles.discord')}</h2>
      <div className="admin-panel-body">
        <form className="admin-form" onSubmit={link}>
          <ProfileSelect
            label={t('admin.profiles.player')}
            profiles={profiles}
            value={playerId}
            onChange={setChosen}
          />
          <label>
            {t('admin.profiles.discordId')}
            <input
              ref={idField}
              value={discordUserId}
              required
              inputMode="numeric"
              pattern="\d{17,20}"
              onChange={(e) => {
                setDiscordUserId(e.target.value.trim());
              }}
            />
          </label>
          <button type="submit" className="auth-button" aria-disabled={busy}>
            {t('admin.profiles.link')}
          </button>
        </form>
        <p>
          {linked === null
            ? t('admin.profiles.notLinked')
            : t('admin.profiles.linked', { id: linked })}
        </p>
        {linked !== null && (
          <button
            type="button"
            className="auth-button auth-button-secondary admin-archive"
            aria-disabled={busy}
            onClick={() => {
              send(() => admin.linkDiscordAccount(playerId, null));
            }}
          >
            {t('admin.profiles.unlink')}
          </button>
        )}
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      </div>
    </section>
  );
}
