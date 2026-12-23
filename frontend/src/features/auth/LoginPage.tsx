import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAccount, useAuthSource } from '../../data/DataContext.tsx';
import type { SignedInUser } from '../../data/auth-source.ts';
import { withoutDiscordReturn } from '../../data/discord-return.ts';
import { DiscordLogo } from '../../shared/components/DiscordLogo.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { TextKey } from '../../shared/i18n/dictionary.ts';

/** Ce que la page dit du rôle de l'utilisateur connecté. */
function roleText({ role, adminExpired }: SignedInUser): TextKey {
  if (role === 'admin') return adminExpired ? 'auth.role.expired' : 'auth.role.admin';
  return role === 'member' ? 'auth.role.member' : 'auth.role.none';
}

/** Se connecter avec Discord, voir son rôle, se déconnecter (ADR 0030). */
export function LoginPage() {
  const { t } = useI18n();
  const auth = useAuthSource();
  const { account, refresh, signOut: closeSession } = useAccount();
  // L'échec du dernier essai fait ici ; `undefined` tant que rien n'a été essayé.
  const [attempt, setAttempt] = useState<TextKey | null>();
  const failure = attempt === undefined && account.status === 'error' ? 'auth.error' : attempt;
  // La connexion a lu l'adresse : avant, la nettoyer perdrait le code de Discord.
  const addressRead =
    account.status === 'error' ? account.returnFailed : account.status !== 'unknown';

  // Relit le compte à chaque visite, session enregistrée ou non : on revient peut-être de Discord.
  useEffect(refresh, [refresh]);

  // Le message s'efface à chaque essai : s'il revient, un lecteur d'écran le relit.
  const startSignIn = () => {
    setAttempt(null);
    auth.signIn().catch(() => {
      setAttempt('auth.error');
    });
  };
  const startSignOut = () => {
    setAttempt(null);
    closeSession().catch(() => {
      setAttempt('account.signOutError');
    });
  };

  const signIn = (
    <button type="button" className="auth-button auth-button-discord" onClick={startSignIn}>
      <DiscordLogo />
      {t('auth.signIn')}
    </button>
  );
  const signOut = (
    <button type="button" className="auth-button auth-button-secondary" onClick={startSignOut}>
      {t('auth.signOut')}
    </button>
  );

  return (
    <section className="auth-page">
      {addressRead && <CleanAddress />}
      <h1 className="page-title">{t('auth.title')}</h1>
      {account.status === 'unknown' && <p role="status">{t('common.loading')}</p>}
      {failure && <p role="alert">{t(failure)}</p>}
      {account.status === 'error' && (
        <div className="auth-actions">
          {signIn}
          {signOut}
        </div>
      )}
      {account.status === 'signedOut' && (
        <>
          <p>{t('auth.intro')}</p>
          {signIn}
        </>
      )}
      {account.status === 'signedIn' && (
        <>
          <p>{t('auth.signedInAs', { name: account.user.name })}</p>
          <p>{t(roleText(account.user))}</p>
          {account.user.adminExpired ? (
            <div className="auth-actions">
              {signIn}
              {signOut}
            </div>
          ) : (
            <div className="auth-actions">
              {account.user.role === 'admin' && (
                <Link to="/admin" className="auth-button">
                  {t('auth.openAdmin')}
                </Link>
              )}
              {signOut}
            </div>
          )}
        </>
      )}
    </section>
  );
}

/**
 * Retire de l'adresse ce que le retour de Discord y a mis : recharger la page
 * ne redit pas un vieil échec. Passe par le routeur, qui suit donc l'adresse.
 */
function CleanAddress() {
  const { pathname, search, hash } = useLocation();
  const clean = { search: withoutDiscordReturn(search), hash: withoutDiscordReturn(hash) };
  if (clean.search === search && clean.hash === hash) return null;
  return <Navigate to={{ pathname, ...clean }} replace />;
}
