import {
  registrationsListed,
  registrationsOpen,
  type RegistrationFacts,
} from '@arrakis/backend/domain';
import { useEffect, useRef, useState } from 'react';
import { useAdminSource } from '../../data/DataContext.tsx';
import { CommandFailed } from '../../data/admin-source.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { desiredRoleKey } from '../../shared/registration/registration.ts';
import { todayInParis } from '../../shared/today.ts';
import { byDesiredRole, type AdminRegistration } from './registrations.ts';
import { useCommand } from './useCommand.ts';

type State =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  /** `null` : la base en ligne n'a pas encore la fonction. */
  | { readonly status: 'ready'; readonly registrations: readonly AdminRegistration[] | null };

/**
 * Les inscrits d'une édition, à retirer jusqu'aux premiers résultats publiés (cas
 * d'usage A9, ADR 0054). Ils se lisent à part : en retirer un ne recharge pas le
 * formulaire de l'édition, où l'admin est peut-être en train d'écrire.
 */
export function EditionRegistrations({
  editionId,
  capacity,
  facts,
}: {
  readonly editionId: string;
  readonly capacity: number | null;
  readonly facts: RegistrationFacts;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [version, setVersion] = useState(0);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [removed, setRemoved] = useState<string | null>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let current = true;
    admin.registrations(editionId).then(
      (registrations) => {
        if (current) setState({ status: 'ready', registrations });
      },
      () => {
        if (current) setState({ status: 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [admin, editionId, version]);

  if (state.status === 'loading') return null;
  if (state.status === 'error') return <p role="alert">{t('registration.list.error')}</p>;
  if (state.registrations === null) return null;
  const today = todayInParis();
  const removable = registrationsListed(facts, today);
  const n = state.registrations.length;
  // Une ligue ou un tournoi n'a pas d'inscriptions : rien à montrer.
  if (!removable && n === 0) return null;

  return (
    <div className="admin-panel">
      <div className="admin-panel-body">
        {/* Le focus y revient quand la ligne d'un inscrit retiré disparaît. */}
        <h2 ref={title} className="admin-import-title" tabIndex={-1}>
          {capacity === null
            ? t('registration.list.title', { n })
            : t('registration.list.titleOf', { n, capacity })}
        </h2>
        <p className="admin-registrations-news" aria-live="polite">
          {removed !== null && t('admin.registrations.removed', { name: removed })}
        </p>
        {!removable && <p>{t('admin.registrations.readOnly')}</p>}
        {n === 0 && <p>{t('registration.list.empty')}</p>}
        {byDesiredRole(state.registrations).map(({ role, registrations }) => (
          <section key={role}>
            <h3 className="admin-registrations-role" id={`admin-registrations-${role}`}>
              {t(desiredRoleKey(role))} · {registrations.length}
            </h3>
            <ul className="admin-registrations" aria-labelledby={`admin-registrations-${role}`}>
              {registrations.map((registration) => (
                <Registration
                  key={registration.registrationId}
                  editionId={editionId}
                  registration={registration}
                  removable={removable}
                  canReturn={registrationsOpen(facts, today)}
                  confirming={confirming === registration.registrationId}
                  onConfirming={(asked) => {
                    setRemoved(null);
                    setConfirming(asked ? registration.registrationId : null);
                  }}
                  onRemoved={() => {
                    setConfirming(null);
                    setRemoved(registration.nickname);
                    setVersion((v) => v + 1);
                    title.current?.focus();
                  }}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Un inscrit : son nom, sa note, et le bouton qui le retire après confirmation. */
function Registration({
  editionId,
  registration: { registrationId, playerId, nickname, rating, tier },
  removable,
  canReturn,
  confirming,
  onConfirming,
  onRemoved,
}: {
  readonly editionId: string;
  readonly registration: AdminRegistration;
  readonly removable: boolean;
  /** Les inscriptions sont ouvertes : retiré, il peut se réinscrire. */
  readonly canReturn: boolean;
  readonly confirming: boolean;
  readonly onConfirming: (asked: boolean) => void;
  readonly onRemoved: () => void;
}) {
  const { t } = useI18n();
  const button = useRef<HTMLButtonElement>(null);
  return (
    <li className="admin-registration">
      <PlayerAvatar nickname={nickname} tier={tier} />
      <div className="admin-registration-text">
        <PlayerName nickname={nickname} />
        {rating === null && (
          <span className="admin-registration-detail">
            {t(playerId === null ? 'admin.registrations.noCard' : 'admin.registrations.noRating')}
          </span>
        )}
      </div>
      {rating !== null && <span className="admin-registration-rating">{rating}</span>}
      {removable && (
        <button
          ref={button}
          type="button"
          className="auth-button auth-button-secondary admin-registration-remove"
          aria-label={t('admin.registrations.removeLabel', { name: nickname })}
          onClick={() => {
            onConfirming(true);
          }}
        >
          {t('admin.registrations.remove')}
        </button>
      )}
      {confirming && (
        <RemovalConfirmation
          editionId={editionId}
          registrationId={registrationId}
          question={t(
            canReturn ? 'admin.registrations.confirm' : 'admin.registrations.confirmFinal',
            { name: nickname },
          )}
          onCancel={() => {
            onConfirming(false);
            button.current?.focus();
          }}
          onRemoved={onRemoved}
        />
      )}
    </li>
  );
}

function RemovalConfirmation({
  editionId,
  registrationId,
  question,
  onCancel,
  onRemoved,
}: {
  readonly editionId: string;
  readonly registrationId: string;
  readonly question: string;
  readonly onCancel: () => void;
  readonly onRemoved: () => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const { busy, failure, send } = useCommand(onRemoved);
  const text = useRef<HTMLParagraphElement>(null);

  // À l'ouverture, puis après un refus : le bouton cliqué s'est désactivé entre-temps.
  useEffect(() => {
    text.current?.focus();
  }, [failure]);

  const remove = async () => {
    try {
      await admin.removeRegistration(editionId, registrationId);
    } catch (error) {
      // Déjà retiré par un autre admin, ou désinscrit : ce que l'admin voulait est fait.
      if (!(error instanceof CommandFailed && error.reason === 'already_done')) throw error;
    }
  };

  return (
    <div className="admin-registration-confirm">
      <p ref={text} tabIndex={-1}>
        {question}
      </p>
      {failure !== null && <p role="alert">{t('admin.failed', { message: failure })}</p>}
      <div className="auth-actions">
        <button
          type="button"
          className="auth-button"
          disabled={busy}
          onClick={() => {
            send(remove);
          }}
        >
          {t('admin.registrations.confirmYes')}
        </button>
        <button
          type="button"
          className="auth-button auth-button-secondary"
          disabled={busy}
          onClick={onCancel}
        >
          {t('admin.cancel')}
        </button>
      </div>
    </div>
  );
}
