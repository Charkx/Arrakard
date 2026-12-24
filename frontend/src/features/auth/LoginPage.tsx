import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAccount, useAuthSource } from '../../data/DataContext.tsx';
import type { SignedInUser } from '../../data/auth-source.ts';
import { forgetReturnPath, returnPath, withoutDiscordReturn } from '../../data/discord-return.ts';
import { DiscordLogo } from '../../shared/components/DiscordLogo.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import type { TextKey } from '../../shared/i18n/dictionary.ts';
import { usePageTitle } from '../../shared/page-title.ts';

/** Ce que la page dit du rôle de l'utilisateur connecté. */
function roleText({ role, adminExpired }: SignedInUser): TextKey {
  if (role === 'admin') return adminExpired ? 'auth.role.expired' : 'auth.role.admin';
  return role === 'member' ? 'auth.role.member' : 'auth.role.none';
}

/** Le dernier essai de connexion ou de déconnexion fait sur cette page. */
type Attempt = 'none' | 'started' | 'signInFailed' | 'signOutFailed';

/** L'échec à dire. Celui du retour de Discord s'efface dès qu'on essaie autre chose. */
function failureText(attempt: Attempt, returnFailed: boolean): TextKey | null {
  if (attempt === 'signInFailed') return 'auth.error';
  if (attempt === 'signOutFailed') return 'account.signOutError';
  return attempt === 'none' && returnFailed ? 'auth.error' : null;
}

/** Se connecter avec Discord, voir son rôle, se déconnecter (ADR 0030). */
export function LoginPage() {
  const { t } = useI18n();
  const auth = useAuthSource();
  usePageTitle(t('auth.title'));
  const { account, returnFailed, refresh, signOut: closeSession } = useAccount();
  const back = useReturnPath();
  const [attempt, setAttempt] = useState<Attempt>('none');
  const failure = failureText(attempt, returnFailed);
  // La connexion a lu l'adresse : avant, la nettoyer perdrait le code de Discord.
  const addressRead =
    returnFailed || account.status === 'signedIn' || account.status === 'signedOut';

  // Relit le compte à chaque visite, session enregistrée ou non : on revient peut-être de Discord.
  useEffect(refresh, [refresh]);

  // Le message s'efface à chaque essai : s'il revient, un lecteur d'écran le relit.
  const startSignIn = () => {
    setAttempt('started');
    auth.signIn().catch(() => {
      setAttempt('signInFailed');
    });
  };
  const startSignOut = () => {
    setAttempt('started');
    closeSession().catch(() => {
      setAttempt('signOutFailed');
    });
  };

  const signIn = (
    <button type="button" className="auth-button" onClick={startSignIn}>
      <DiscordLogo />
      {t('auth.signIn')}
    </button>
  );
  const signOut = (
    <button type="button" className="auth-button auth-button-secondary" onClick={startSignOut}>
      {t('auth.signOut')}
    </button>
  );

  if (back !== null && account.status === 'signedIn' && !returnFailed) {
    return <GoBack to={back} />;
  }

  return (
    <section className="auth-page">
      {addressRead && <CleanAddress />}
      <h1 className="page-title">{t('auth.title')}</h1>
      {failure && <p role="alert">{t(failure)}</p>}
      <LoadArea
        className="auth-page"
        status={account.status === 'unknown' ? 'loading' : account.status}
        error={t('auth.unread')}
        onRetry={() => {
          setAttempt('none');
          refresh();
        }}
        loading={<EmptyBlock size="small" />}
      >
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
      </LoadArea>
      {/* Sans compte lisible, on peut encore en changer. */}
      {account.status === 'error' && (
        <div className="auth-actions">
          {signIn}
          {signOut}
        </div>
      )}
    </section>
  );
}

/**
 * La page d'où l'on est parti se connecter, au retour de Discord seulement. Qui
 * ouvre la page de connexion lui-même veut y rester : on oublie l'autre.
 */
function useReturnPath(): string | null {
  const { search, hash } = useLocation();
  const [back] = useState(() =>
    withoutDiscordReturn(search) !== search || withoutDiscordReturn(hash) !== hash
      ? returnPath()
      : null,
  );
  useEffect(() => {
    if (back === null) forgetReturnPath();
  }, [back]);
  return back;
}

/** Revient à cette page, une seule fois. */
function GoBack({ to }: { readonly to: string }) {
  useEffect(forgetReturnPath, []);
  return <Navigate to={to} replace />;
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
