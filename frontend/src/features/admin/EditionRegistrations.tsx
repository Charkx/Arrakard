import {
  registrationsListed,
  registrationsOpen,
  registrationsRemovable,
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
import { byDesiredRole, isBack, type AdminRegistration } from './registrations.ts';
import { useCommand } from './useCommand.ts';

/** `reading` : la lecture dont vient cet état ; une nouvelle suit chaque retrait. */
type State =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly reading: number }
  | {
      readonly status: 'ready';
      readonly reading: number;
      /** `null` : la base en ligne n'a pas encore la fonction. */
      readonly registrations: readonly AdminRegistration[] | null;
    };

/** Le dernier retrait demandé, et ce que le serveur en a dit. */
interface Removal {
  readonly registration: AdminRegistration;
  /** `already_done` : l'inscription n'existait plus. Le joueur a pu se réinscrire depuis. */
  readonly alreadyDone: boolean;
  /** La liste affichée à ce moment-là. */
  readonly before: readonly AdminRegistration[];
}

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
  /** Null si les matchs de l'édition n'ont pas pu être lus : on ne retire alors personne. */
  readonly facts: RegistrationFacts | null;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [reading, setReading] = useState(0);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [removal, setRemoval] = useState<Removal | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let current = true;
    admin.registrations(editionId).then(
      (registrations) => {
        if (current) setState({ status: 'ready', reading, registrations });
      },
      () => {
        if (current) setState({ status: 'error', reading });
      },
    );
    return () => {
      current = false;
    };
  }, [admin, editionId, reading]);

  if (state.status === 'loading') return null;
  const registrations = state.status === 'ready' ? state.registrations : [];
  if (registrations === null) return null;
  const failed = state.status === 'error';
  const today = todayInParis();
  const listed = facts !== null && registrationsListed(facts, today);
  const removable = facts !== null && registrationsRemovable(facts, today);
  const n = registrations.length;
  // Une ligue ou un tournoi n'a pas d'inscriptions : rien à montrer.
  if (!failed && !listed && n === 0 && removal === null) return null;

  const title = () => {
    if (failed) return t('registration.list.label');
    return capacity === null
      ? t('registration.list.title', { n })
      : t('registration.list.titleOf', { n, capacity });
  };
  /** Ce qu'il est advenu du dernier retrait ; s'il était déjà fait, seule la liste relue le dit. */
  const news = () => {
    if (removal === null) return null;
    const { registration, alreadyDone, before } = removal;
    if (alreadyDone) {
      if (state.reading !== reading) return null;
      if (failed || isBack(registration, before, registrations)) {
        return t('admin.registrations.changed');
      }
    }
    return t('admin.registrations.removed', { name: registration.nickname });
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel-body">
        {/* Le focus y revient quand la ligne d'un inscrit retiré disparaît. */}
        <h2 ref={heading} className="admin-import-title" tabIndex={-1}>
          {title()}
        </h2>
        <p className="admin-registrations-news" aria-live="polite">
          {news()}
        </p>
        {failed && <p role="alert">{t('registration.list.error')}</p>}
        {n > 0 && !removable && (
          <p>
            {t(facts === null ? 'admin.registrations.unknown' : 'admin.registrations.readOnly')}
          </p>
        )}
        {!failed && n === 0 && <p>{t('registration.list.empty')}</p>}
        {byDesiredRole(registrations).map(({ role, registrations: sameRole }) => (
          <section key={role}>
            <h3 className="admin-registrations-role" id={`admin-registrations-${role}`}>
              {t(desiredRoleKey(role))} · {sameRole.length}
            </h3>
            <ul className="admin-registrations" aria-labelledby={`admin-registrations-${role}`}>
              {sameRole.map((registration) => (
                <Registration
                  key={registration.registrationId}
                  editionId={editionId}
                  registration={registration}
                  removable={removable}
                  canReturn={facts !== null && registrationsOpen(facts, today)}
                  confirming={confirming === registration.registrationId}
                  onConfirming={(asked) => {
                    setRemoval(null);
                    setConfirming(asked ? registration.registrationId : null);
                  }}
                  onRemoved={(alreadyDone) => {
                    setConfirming(null);
                    setRemoval({ registration, alreadyDone, before: registrations });
                    setReading((r) => r + 1);
                    heading.current?.focus();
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
  readonly onRemoved: (alreadyDone: boolean) => void;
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
  readonly onRemoved: (alreadyDone: boolean) => void;
}) {
  const { t } = useI18n();
  const admin = useAdminSource();
  const { busy, failure, send } = useCommand(() => undefined);
  const text = useRef<HTMLParagraphElement>(null);

  // À l'ouverture, puis après un refus : le bouton cliqué s'est désactivé entre-temps.
  useEffect(() => {
    text.current?.focus();
  }, [failure]);

  /** Rend si c'était déjà fait : retiré par un autre admin, ou désinscrit. Ce n'est pas un échec. */
  const remove = async () => {
    try {
      await admin.removeRegistration(editionId, registrationId);
      return false;
    } catch (error) {
      if (error instanceof CommandFailed && error.reason === 'already_done') return true;
      throw error;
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
            send(remove, onRemoved);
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
