import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuthSource } from '../../data/DataContext.tsx';
import { SignInFailed, type SignedInUser } from '../../data/auth-source.ts';
import { withoutDiscordReturn } from '../../data/discord-return.ts';
import { DiscordLogo } from '../../shared/components/DiscordLogo.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { TextKey } from '../../shared/i18n/dictionary.ts';

type State =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | { readonly status: 'ready'; readonly user: SignedInUser | null };

/** Ce que la page dit du rôle de l'utilisateur connecté. */
function roleText({ role, adminExpired }: SignedInUser): TextKey {
  if (role === 'admin') return adminExpired ? 'auth.role.expired' : 'auth.role.admin';
  return role === 'member' ? 'auth.role.member' : 'auth.role.none';
}

/** Se connecter avec Discord, voir son rôle, se déconnecter (ADR 0030). */
export function LoginPage() {
  const { t } = useI18n();
  const auth = useAuthSource();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [failed, setFailed] = useState(false);
  // Vrai quand la connexion a lu l'adresse : avant, la nettoyer perdrait le code de Discord.
  const [addressRead, setAddressRead] = useState(false);

  useEffect(() => {
    let current = true;
    auth.currentUser().then(
      (user) => {
        if (!current) return;
        setState({ status: 'ready', user });
        setAddressRead(true);
      },
      (error: unknown) => {
        if (!current) return;
        setAddressRead(error instanceof SignInFailed);
        setState({ status: 'error' });
        setFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [auth]);

  // Le message s'efface à chaque essai : s'il revient, un lecteur d'écran le relit.
  const startSignIn = () => {
    setFailed(false);
    auth.signIn().catch(() => {
      setFailed(true);
    });
  };

  const signIn = (
    <button type="button" className="auth-button auth-button-discord" onClick={startSignIn}>
      <DiscordLogo />
      {t('auth.signIn')}
    </button>
  );
  const signOut = (
    <button
      type="button"
      className="auth-button auth-button-secondary"
      onClick={() => {
        void auth.signOut().then(() => {
          setState({ status: 'ready', user: null });
          setFailed(false);
        });
      }}
    >
      {t('auth.signOut')}
    </button>
  );

  return (
    <section className="auth-page">
      {addressRead && <CleanAddress />}
      <h1 className="page-title">{t('auth.title')}</h1>
      {state.status === 'loading' && <p role="status">{t('common.loading')}</p>}
      {failed && <p role="alert">{t('auth.error')}</p>}
      {state.status === 'error' && (
        <div className="auth-actions">
          {signIn}
          {signOut}
        </div>
      )}
      {state.status === 'ready' && state.user === null && (
        <>
          <p>{t('auth.intro')}</p>
          {signIn}
        </>
      )}
      {state.status === 'ready' && state.user !== null && (
        <>
          <p>{t('auth.signedInAs', { name: state.user.name })}</p>
          <p>{t(roleText(state.user))}</p>
          {state.user.adminExpired ? (
            <div className="auth-actions">
              {signIn}
              {signOut}
            </div>
          ) : (
            <div className="auth-actions">
              {state.user.role === 'admin' && (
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
