import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAccount } from '../../data/DataContext.tsx';
import { hasDiscordCode } from '../../data/discord-return.ts';
import { Button } from '../../shared/components/Button.tsx';
import { DiscordLogo } from '../../shared/components/DiscordLogo.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { AccountPill } from './AccountPill.tsx';
import './account.css';

/**
 * Le compte, au bout de la barre du haut : « Se connecter » pour un visiteur, la
 * pastille et son menu pour un connecté (maquettes `hub-connecte`, `menu-compte`).
 */
export function AccountArea() {
  const { t } = useI18n();
  const { account, signOut } = useAccount();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const signIn = useRef<HTMLAnchorElement>(null);
  const signedOutHere = useRef(false);

  // Le bouton qui avait le focus disparaît avec le menu : « Se connecter » le reprend.
  useEffect(() => {
    if (account.status !== 'signedOut' || !signedOutHere.current) return;
    signedOutHere.current = false;
    signIn.current?.focus();
  }, [account.status]);

  const signOutHere = async () => {
    signedOutHere.current = true;
    try {
      await signOut();
    } catch (error) {
      signedOutHere.current = false;
      throw error;
    }
    // Une page d'admin resterait affichée avec ce qu'elle a déjà lu.
    if (pathname.startsWith('/admin')) await navigate('/login');
  };

  if (account.status === 'signedIn') {
    return <AccountPill user={account.user} card={account.card} signOut={signOutHere} />;
  }
  // On ne sait pas encore, mais quelqu'un est sans doute connecté : la place est gardée.
  const returning = pathname === '/login' && hasDiscordCode(search);
  if (account.status === 'unknown' && (account.savedSession || returning)) {
    return <span className="account-loading" aria-hidden="true" />;
  }
  // La session existe, mais n'a pas pu être vérifiée : la page de connexion dit pourquoi.
  if (account.status === 'error' && account.savedSession) {
    return (
      <Link to="/login" className="account-unverified">
        {t('account.mine')}
      </Link>
    );
  }
  return (
    <Button
      to="/login"
      className="navbar-sign-in"
      ref={signIn}
      aria-current={pathname === '/login' ? 'page' : undefined}
    >
      <DiscordLogo />
      <span className="navbar-sign-in-text">{t('nav.login')}</span>
    </Button>
  );
}
