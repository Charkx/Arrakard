import { DESIRED_ROLES, type DesiredRole } from '@arrakis/backend/domain';
import { useId, useRef, useState } from 'react';
import { DISCORD_INVITE } from '../discord-invite.ts';
import { useI18n } from '../i18n/i18n.tsx';
import type { MyRegistration, RegistrationActions, RegistrationFailure } from './registration.ts';
import './registration.css';

/**
 * S'inscrire à une édition, choisir son rôle, le changer ou annuler (cas d'usage
 * J3). Il ne décide de rien : le serveur accepte ou refuse, et la page qui le
 * montre sait si les inscriptions sont ouvertes.
 */
export function RegistrationPanel({
  mine,
  full,
  actions,
}: {
  readonly mine: MyRegistration;
  /** L'édition a atteint sa capacité. */
  readonly full: boolean;
  readonly actions: RegistrationActions;
}) {
  const { t } = useI18n();
  const [choosing, setChoosing] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<RegistrationFailure | null>(null);
  const main = useRef<HTMLButtonElement>(null);
  const choicesId = useId();

  /** Envoie une action. Le bouton cliqué peut disparaître : le focus revient au bouton principal. */
  const send = async (action: () => Promise<RegistrationFailure | null>) => {
    setPending(true);
    setFailure(null);
    const failed = await action();
    setPending(false);
    setFailure(failed);
    if (failed === null) setChoosing(false);
    main.current?.focus();
  };

  if (mine.status === 'loading') return <div className="reg-panel" aria-busy="true" />;

  const role = mine.status === 'ready' ? mine.role : null;

  return (
    <div className="reg-panel">
      {/* Annoncé à chaque changement, sans que le lecteur d'écran perde sa place. */}
      <p className="reg-state" aria-live="polite">
        {role !== null && t('registration.registered', { role: t(`registration.role.${role}`) })}
      </p>
      {mine.status === 'unavailable' && <p className="reg-note">{t('registration.unavailable')}</p>}
      {mine.status === 'notMember' && (
        <>
          <p className="reg-note">{t('registration.notMember')}</p>
          <div className="reg-actions">
            <a className="reg-button" href={DISCORD_INVITE} rel="noreferrer">
              {t('registration.joinDiscord')}
            </a>
            <button
              type="button"
              className="reg-button reg-button-quiet"
              disabled={pending}
              onClick={() => void send(actions.signIn)}
            >
              {t('registration.signInAgain')}
            </button>
          </div>
        </>
      )}
      {mine.status === 'signedOut' && (
        <button
          type="button"
          className="reg-button"
          disabled={full || pending}
          onClick={() => void send(actions.signIn)}
        >
          {t(full ? 'registration.full' : 'registration.withDiscord')}
        </button>
      )}
      {mine.status === 'ready' && (
        <>
          <div className="reg-actions">
            <button
              ref={main}
              type="button"
              className="reg-button"
              disabled={role === null && full}
              aria-expanded={choosing}
              aria-controls={choosing ? choicesId : undefined}
              onClick={() => {
                setFailure(null);
                setChoosing(!choosing);
              }}
            >
              {role !== null
                ? t('registration.change')
                : t(full ? 'registration.full' : 'registration.register')}
            </button>
            {role !== null && (
              <button
                type="button"
                className="reg-button reg-button-quiet"
                disabled={pending}
                onClick={() => void send(actions.unregister)}
              >
                {t('registration.unregister')}
              </button>
            )}
          </div>
          {choosing && (role !== null || !full) && (
            <RoleChoice
              id={choicesId}
              current={role}
              pending={pending}
              onConfirm={(wanted) => void send(() => actions.register(wanted))}
              onCancel={() => {
                setFailure(null);
                setChoosing(false);
                main.current?.focus();
              }}
            />
          )}
          {mine.withoutCard && <p className="reg-note">{t('registration.withoutCard')}</p>}
        </>
      )}
      {failure !== null && (
        <p className="reg-note reg-failure" role="alert">
          {t(`registration.failure.${failure}`)}
        </p>
      )}
    </div>
  );
}

function RoleChoice({
  id,
  current,
  pending,
  onConfirm,
  onCancel,
}: {
  readonly id: string;
  readonly current: DesiredRole | null;
  readonly pending: boolean;
  readonly onConfirm: (role: DesiredRole) => void;
  readonly onCancel: () => void;
}) {
  const { t } = useI18n();
  const [chosen, setChosen] = useState(current);
  return (
    <form
      id={id}
      className="reg-choice"
      onSubmit={(event) => {
        event.preventDefault();
        if (chosen !== null) onConfirm(chosen);
      }}
    >
      <fieldset className="reg-roles">
        <legend>{t('registration.whichRole')}</legend>
        {DESIRED_ROLES.map((role) => (
          <label key={role} className="reg-role">
            <input
              type="radio"
              name={`${id}-role`}
              checked={chosen === role}
              onChange={() => {
                setChosen(role);
              }}
            />
            {t(`registration.role.${role}`)}
          </label>
        ))}
      </fieldset>
      <div className="reg-actions">
        <button type="submit" className="reg-button" disabled={chosen === null || pending}>
          {t('registration.confirm')}
        </button>
        <button type="button" className="reg-button reg-button-quiet" onClick={onCancel}>
          {t('registration.cancel')}
        </button>
      </div>
    </form>
  );
}
