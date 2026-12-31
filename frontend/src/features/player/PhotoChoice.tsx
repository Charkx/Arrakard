import type { Role, Tier } from '@arrakis/backend/domain';
import { useState } from 'react';
import type { PhotoStatus } from '../../data/auth-source.ts';
import { useAuthSource } from '../../data/DataContext.tsx';
import { Button } from '../../shared/components/Button.tsx';
import type { TextKey } from '../../shared/i18n/dictionary.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { usePlayerPhotos } from '../../shared/identity/player-photos.ts';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { reasonOf } from './customization.ts';
import { SignInAgain } from './SignInAgain.tsx';

/** Le joueur dont la carte se personnalise. */
export interface PhotoOwner {
  readonly playerId: string;
  readonly nickname: string;
  readonly tier: Tier | null;
  readonly role: Role | null;
}

/** Fait partir une demande ; la fenêtre ne se ferme pas avant la réponse. */
export type Send = <T>(request: () => Promise<T>) => Promise<T>;

const FAILURES: Readonly<Record<string, TextKey>> = {
  not_found: 'customize.failure.noCard',
  forbidden: 'registration.notMember',
};

/**
 * Montrer ou retirer sa photo Discord (ADR 0075). Le choix part tout de suite, sans attendre
 * « Enregistrer » : une photo qu'on retire doit disparaître au clic.
 */
export function PhotoChoice({
  owner,
  isSending,
  send,
}: {
  readonly owner: PhotoOwner;
  /** Quelque chose part déjà : la photo attend. */
  readonly isSending: boolean;
  readonly send: Send;
}) {
  const { t } = useI18n();
  const auth = useAuthSource();
  const { status, urls, reload, forget } = usePlayerPhotos();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<PhotoStatus | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const isShown = urls.has(owner.playerId);

  const change = async () => {
    if (isSending || pending) return;
    setPending(true);
    setResult(null);
    setFailure(null);
    try {
      const photo = await send(() => auth.changePhoto(!isShown));
      if (photo !== 'shown') forget(owner.playerId);
      await reload();
      setResult(photo);
    } catch (error) {
      setFailure(reasonOf(error));
    } finally {
      setPending(false);
    }
  };

  // La base en ligne n'a pas encore les photos : rien à proposer.
  if (status === 'unavailable') return null;
  return (
    <div className="cc-group cc-photo">
      <div className="cc-photo-row">
        <PlayerAvatar {...owner} />
        <div className="cc-group">
          <h3>{t('customize.photo')}</h3>
          <LoadArea
            status={status}
            error={t('customize.photo.error')}
            onRetry={() => void reload()}
            className="cc-group"
            part
          >
            <p className="reg-note">
              {t(isShown ? 'customize.photo.source' : 'customize.photo.hidden')}
            </p>
            {/* Pas `disabled` pendant l'envoi : le bouton perdrait le focus du clavier. */}
            <Button
              variant="quiet"
              aria-disabled={isSending || pending}
              onClick={() => void change()}
            >
              {t(isShown ? 'customize.photo.remove' : 'customize.photo.show')}
            </Button>
            <p className="reg-state" aria-live="polite">
              {pending
                ? t('customize.photo.pending')
                : result && t(`customize.photo.result.${result}`)}
            </p>
          </LoadArea>
        </div>
      </div>
      {failure === 'unauthenticated' ? (
        <SignInAgain message={t('registration.expired')} />
      ) : (
        failure !== null && (
          <p className="reg-note reg-failure" role="alert">
            {t(FAILURES[failure] ?? 'customize.photo.failed')}
          </p>
        )
      )}
    </div>
  );
}
