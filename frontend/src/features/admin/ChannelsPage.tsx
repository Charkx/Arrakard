import { useState, type SyntheticEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAdminSource } from '../../data/DataContext.tsx';
import { CommandFailed, type AdminSource } from '../../data/admin-source.ts';
import { useLostFocus } from '../../shared/focus.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { useAdminData } from './useAdminData.ts';
import { useCommand, useStaleEdition } from './useCommand.ts';

const readChannels = (admin: AdminSource) => admin.followedChannels();

/** Les chaînes Twitch suivies : en ajouter, en retirer, changer leur ordre (cas d'usage A10, ADR 0059). */
export function ChannelsPage() {
  const { t } = useI18n();
  const { state, reload, reread } = useAdminData(readChannels);
  usePageTitle(t('admin.channels.title'));

  if (state.status === 'refused') return <Navigate to="/login" replace />;

  return (
    <LoadArea
      className="admin-page"
      status={state.status}
      error={t('admin.channels.error')}
      onRetry={reload}
      rereadFailed={reread === 'failed'}
      header={
        <>
          <Link className="admin-back" to="/admin">
            {t('admin.back')}
          </Link>
          <h1 className="page-title">{t('admin.channels.title')}</h1>
        </>
      }
    >
      {state.status === 'ready' &&
        (state.data === null ? (
          <p>{t('admin.channels.missing')}</p>
        ) : (
          <ChannelsPanel
            channels={state.data}
            rereading={reread === 'pending'}
            onChanged={reload}
          />
        ))}
    </LoadArea>
  );
}

function ChannelsPanel({
  channels,
  rereading,
  onChanged,
}: {
  /** Les noms des chaînes, dans l'ordre. */
  readonly channels: readonly string[];
  /** La liste montrée est encore l'ancienne : un changement partirait d'elle, et serait refusé. */
  readonly rereading: boolean;
  readonly onChanged: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [written, setWritten] = useState('');
  const [news, setNews] = useState<string | null>(null);
  const { stale, saved, changedElsewhere } = useStaleEdition(onChanged);
  const { busy, failure, send } = useCommand(saved, changedElsewhere);
  // La ligne d'une chaîne retirée disparaît avec le bouton cliqué.
  const heading = useLostFocus<HTMLHeadingElement>(channels.length);
  const waiting = busy || rereading;

  const change = (action: () => Promise<void>, done: string, onDone?: () => void) => {
    if (waiting) return;
    setNews(null);
    const run = async () => {
      try {
        await action();
      } catch (error) {
        // Un autre admin vient d'ajouter ou de retirer cette chaîne : la liste relue le montre.
        if (error instanceof CommandFailed && error.reason === 'already_done') onChanged();
        throw error;
      }
    };
    send(run, () => {
      setNews(done);
      onDone?.();
    });
  };

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    change(
      () => admin.followChannel(written),
      t('admin.channels.followed'),
      () => {
        setWritten('');
      },
    );
  };

  /** Échange la chaîne avec sa voisine ; au bout de la liste, il n'y en a pas. */
  const move = (from: number, to: number) => {
    const [login, neighbour] = [channels[from], channels[to]];
    if (login === undefined || neighbour === undefined) return;
    change(
      () => admin.reorderFollowedChannels(channels, channels.with(from, neighbour).with(to, login)),
      t('admin.channels.moved', { channel: login, n: to + 1 }),
    );
  };

  return (
    <section className="admin-panel">
      <h2 ref={heading} id="followed-channels" className="admin-season-title">
        {t('admin.channels.list')}
      </h2>
      <div className="admin-panel-body">
        <p>{t('admin.channels.help')}</p>
        <p className="admin-registrations-news" aria-live="polite">
          {stale ? t('admin.channels.stale') : news}
        </p>
        {channels.length === 0 ? (
          <p>{t('admin.channels.empty')}</p>
        ) : (
          <ol className="admin-registrations" aria-labelledby="followed-channels">
            {channels.map((login, i) => (
              <li key={login} className="admin-registration">
                <span className="admin-registration-detail">{i + 1}</span>
                <a
                  className="admin-back admin-registration-text"
                  href={`https://www.twitch.tv/${login}`}
                  rel="noreferrer"
                >
                  {login}
                </a>
                <div className="admin-channel-actions">
                  <button
                    type="button"
                    className="auth-button auth-button-secondary"
                    aria-label={t('admin.channels.upLabel', { channel: login })}
                    aria-disabled={waiting || i === 0}
                    onClick={() => {
                      move(i, i - 1);
                    }}
                  >
                    {t('admin.channels.up')}
                  </button>
                  <button
                    type="button"
                    className="auth-button auth-button-secondary"
                    aria-label={t('admin.channels.downLabel', { channel: login })}
                    aria-disabled={waiting || i === channels.length - 1}
                    onClick={() => {
                      move(i, i + 1);
                    }}
                  >
                    {t('admin.channels.down')}
                  </button>
                  <button
                    type="button"
                    className="auth-button auth-button-secondary"
                    aria-label={t('admin.channels.removeLabel', { channel: login })}
                    aria-disabled={waiting}
                    onClick={() => {
                      change(
                        () => admin.unfollowChannel(login),
                        t('admin.channels.removed', { channel: login }),
                      );
                    }}
                  >
                    {t('admin.channels.remove')}
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
        <form className="admin-form" onSubmit={submit}>
          <label>
            {t('admin.channels.name')}
            <input
              value={written}
              required
              maxLength={200}
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) => {
                setWritten(e.target.value);
              }}
            />
          </label>
          <button type="submit" className="auth-button" aria-disabled={waiting}>
            {t('admin.channels.follow')}
          </button>
        </form>
        {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      </div>
    </section>
  );
}
