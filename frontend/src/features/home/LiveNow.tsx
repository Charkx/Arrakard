import type { LiveStream } from '@arrakis/backend/domain';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '../../shared/components/Button.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { HomeEdition } from './home.ts';
import './live.css';

/** Le direct (cas d'usage S4, maquette : `hub-live`), à la place de la prochaine édition et du top 3. */
export function LiveNow({
  live,
  editions,
}: {
  /** Les chaînes en direct, dans l'ordre des admins ; au moins une. */
  readonly live: readonly LiveStream[];
  /** Les éditions diffusées du jour : « Le match » mène à la seule, ou manque s'il y en a plusieurs. */
  readonly editions: readonly HomeEdition[];
}) {
  const { t } = useI18n();
  const fits = usePlayerFits();
  const edition = editions.length === 1 ? editions[0] : undefined;
  const [launched, setLaunched] = useState<string | null>(null);
  const watched = live.find(({ channel }) => channel === launched);
  // La vidéo lancée s'arrête avec sa diffusion, ou faute de place : elle ne repartira pas seule.
  if (launched !== null && (watched === undefined || !fits)) setLaunched(null);

  // Lancée, une chaîne reste, même si une mieux placée démarre.
  const shown = watched ?? live[0];
  if (shown === undefined) return null;
  const { channel, title } = shown;
  return (
    <>
      <section className="home-live" aria-label={t('home.live')}>
        <p className="home-live-badge">{t('home.live')}</p>
        {/* Le titre vient de Twitch : du texte, isolé du sens d'écriture de la page. */}
        <h2 className="home-live-title">
          <bdi>{title || channel}</bdi>
        </h2>
        {title !== '' && (
          <p className="home-live-channel">{t('home.live.channel', { name: channel })}</p>
        )}
        <div className="home-live-actions">
          <a
            className="home-live-watch"
            href={`https://www.twitch.tv/${encodeURIComponent(channel)}`}
            rel="noreferrer"
          >
            {t('home.live.watch')}
          </a>
          {edition && (
            <Button
              variant="quiet"
              to={`/event/${edition.editionId}`}
              aria-label={t('home.live.match.name', { name: edition.name })}
            >
              {t('home.live.match')}
            </Button>
          )}
        </div>
      </section>
      {fits &&
        (channel === launched ? (
          <Player channel={channel} />
        ) : (
          <Still
            onLaunch={() => {
              setLaunched(channel);
            }}
          />
        ))}
    </>
  );
}

/** L'image fixe du site ; le clic la remplace par le lecteur. Avant lui, rien ne vient de Twitch. */
function Still({ onLaunch }: { readonly onLaunch: () => void }) {
  const { t } = useI18n();
  return (
    <div className="home-live-video home-live-still">
      <button type="button" onClick={onLaunch}>
        <span aria-hidden="true">▶</span> {t('home.live.launch')}
      </button>
      <p>{t('home.live.cookies')}</p>
    </div>
  );
}

function Player({ channel }: { readonly channel: string }) {
  const { t } = useI18n();
  const frame = useRef<HTMLIFrameElement>(null);
  // Le bouton qui avait le focus vient de disparaître.
  useEffect(() => {
    frame.current?.focus({ preventScroll: true });
  }, []);
  // `parent` : Twitch n'accepte de s'afficher que sur le site annoncé.
  const query = new URLSearchParams({ channel, parent: location.hostname, muted: 'true' });
  return (
    <iframe
      ref={frame}
      className="home-live-video"
      src={`https://player.twitch.tv/?${query.toString()}`}
      title={t('home.live.player', { name: channel })}
      allow="autoplay; fullscreen"
      allowFullScreen
    />
  );
}

/** Les 400 px que Twitch demande, les marges de la page (32) et une barre de défilement (16). */
const TOO_NARROW = '(max-width: 447px)';

function onWidthChange(listener: () => void) {
  const query = window.matchMedia(TOO_NARROW);
  query.addEventListener('change', listener);
  return () => {
    query.removeEventListener('change', listener);
  };
}

/** Pas en CSS : un lecteur seulement caché continuerait de jouer quand le téléphone tourne. */
const usePlayerFits = (): boolean =>
  !useSyncExternalStore(onWidthChange, () => window.matchMedia(TOO_NARROW).matches);
