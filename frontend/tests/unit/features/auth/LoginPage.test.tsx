import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '#src/App.tsx';
import {
  lazyAuthSource,
  SignInFailed,
  type AuthSource,
  type SignedInUser,
} from '#src/data/auth-source.ts';
import { DataProvider } from '#src/data/DataContext.tsx';
import { supabaseSession } from '#src/data/supabase-auth.ts';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import { inMemorySource, NOBODY, openSite, REFUSED } from '#support/render.tsx';
import { announced, forever, pageTitle, retryButton } from '#support/page-states.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

/** Une connexion simulée : cet utilisateur est connecté, ou personne. */
function fakeAuth(user: SignedInUser | null | 'fails') {
  const auth = {
    ...NOBODY,
    currentUser: vi.fn(() =>
      user === 'fails' ? Promise.reject(new Error('Discord injoignable')) : Promise.resolve(user),
    ),
    signIn: vi.fn(() => Promise.resolve()),
    signOut: vi.fn(() => Promise.resolve()),
  } satisfies AuthSource;
  return auth;
}

describe('la page de connexion', () => {
  it('propose de se connecter avec Discord à un visiteur', async () => {
    const auth = fakeAuth(null);
    openSite('/login', { auth });

    fireEvent.click(await screen.findByRole('button', { name: 'Se connecter avec Discord' }));

    expect(auth.signIn).toHaveBeenCalledOnce();
  });

  it('dit à un admin qu’il est admin de l’organisation', async () => {
    openSite('/login', {
      auth: fakeAuth({ accountId: 'u-1', name: 'Kinox', role: 'admin', adminExpired: false }),
    });

    expect(await screen.findByText('Connecté en tant que Kinox.')).toBeTruthy();
    expect(screen.getByText('Tu es admin d’Arrakis.')).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'Ouvrir l’espace admin' }));
    expect(screen.getByTestId('address').textContent).toBe('/admin');
  });

  it('dit à un joueur du serveur qu’il est membre, sans droits d’admin', async () => {
    openSite('/login', {
      auth: fakeAuth({ accountId: 'u-1', name: 'Lanterne', role: 'member', adminExpired: false }),
    });

    expect(await screen.findByText('Tu es membre d’Arrakis, sans droits d’admin.')).toBeTruthy();
  });

  it('dit à un compte hors du serveur Discord qu’il n’est pas membre', async () => {
    openSite('/login', {
      auth: fakeAuth({ accountId: 'u-1', name: 'Visiteur', role: null, adminExpired: false }),
    });

    expect(await screen.findByText(/pas sur le serveur Discord d’Arrakis/)).toBeTruthy();
  });

  it('demande à un admin non revérifié depuis 7 jours de se reconnecter', async () => {
    const auth = fakeAuth({ accountId: 'u-1', name: 'Kinox', role: 'admin', adminExpired: true });
    openSite('/login', { auth });

    expect(await screen.findByText(/pas été revérifiés depuis 7 jours/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter avec Discord' }));
    expect(auth.signIn).toHaveBeenCalledOnce();
  });

  it('déconnecte, puis propose de se reconnecter', async () => {
    const auth = fakeAuth({ accountId: 'u-1', name: 'Kinox', role: 'admin', adminExpired: false });
    openSite('/login', { auth });

    fireEvent.click(await screen.findByRole('button', { name: 'Se déconnecter' }));

    expect(await screen.findByRole('button', { name: 'Se connecter avec Discord' })).toBeTruthy();
    expect(auth.signOut).toHaveBeenCalledOnce();
  });

  it('dit que le compte n’a pas pu être lu, et propose d’en changer ou de se déconnecter', async () => {
    const auth = fakeAuth('fails');
    openSite('/login', { auth });

    expect(await screen.findByText(/^Ton compte n’a pas pu être lu/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter avec Discord' }));
    expect(auth.signIn).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    expect(auth.signOut).toHaveBeenCalledOnce();
  });

  it('garde son titre pendant l’attente', () => {
    openSite('/login', { auth: { ...NOBODY, currentUser: forever } });

    expect(pageTitle()).toBe('Connexion');
    expect(announced()).toEqual(['Chargement…']);
  });

  it('« Réessayer » relit le compte', async () => {
    const auth = fakeAuth(null);
    auth.currentUser.mockRejectedValueOnce(new Error('réseau coupé'));
    openSite('/login', { auth });

    fireEvent.click(await retryButton());

    expect(await screen.findByRole('button', { name: 'Se connecter avec Discord' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(auth.currentUser).toHaveBeenCalledTimes(2);
  });

  describe('après une inscription commencée sur une édition', () => {
    const MEMBER = {
      accountId: 'u-1',
      name: 'Lanterne',
      role: 'member',
      adminExpired: false,
    } as const;
    const address = () => screen.getByTestId('address').textContent;

    beforeEach(() => {
      sessionStorage.setItem('arrakis_return', '/event/e-1');
    });

    it('le retour de Discord ramène sur l’édition, une seule fois', async () => {
      openSite('/login?code=abc', { auth: fakeAuth(MEMBER) });

      await waitFor(() => {
        expect(address()).toBe('/event/e-1');
      });
      expect(sessionStorage.getItem('arrakis_return')).toBeNull();
    });

    it('une connexion ratée reste ici, et le prochain essai ramènera sur l’édition', async () => {
      const auth = fakeAuth(null);
      auth.currentUser.mockRejectedValueOnce(new SignInFailed('refus'));
      openSite('/login?error=access_denied', { auth });

      expect((await screen.findByRole('alert')).textContent).toBe('La connexion a échoué.');
      await waitFor(() => {
        expect(address()).toBe('/login');
      });
      expect(sessionStorage.getItem('arrakis_return')).toBe('/event/e-1');
    });

    it('ouvrir la page de connexion soi-même oublie l’édition', async () => {
      openSite('/login', { auth: fakeAuth(MEMBER) });

      expect(await screen.findByText('Connecté en tant que Lanterne.')).toBeTruthy();
      expect(address()).toBe('/login');
      expect(sessionStorage.getItem('arrakis_return')).toBeNull();
    });
  });

  it('dit que Discord ne répond pas au clic', async () => {
    const auth = fakeAuth(null);
    auth.signIn.mockRejectedValueOnce(new Error('Discord injoignable'));
    openSite('/login', { auth });
    const signIn = await screen.findByRole('button', { name: 'Se connecter avec Discord' });

    fireEvent.click(signIn);

    expect((await screen.findByRole('alert')).textContent).toBe('La connexion a échoué.');
  });

  it('laisse réessayer après un échec au clic, et efface le message', async () => {
    const auth = fakeAuth(null);
    auth.signIn.mockRejectedValueOnce(new Error('Discord injoignable'));
    openSite('/login', { auth });
    const signIn = await screen.findByRole('button', { name: 'Se connecter avec Discord' });
    fireEvent.click(signIn);
    await screen.findByRole('alert');

    fireEvent.click(signIn);

    expect(auth.signIn).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('est accessible depuis la barre de navigation', async () => {
    openSite('/leaderboard', { auth: fakeAuth(null) });

    fireEvent.click(screen.getByRole('link', { name: 'Se connecter' }));

    expect(screen.getByTestId('address').textContent).toBe('/login');
    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeTruthy();
  });
});

describe('l’adresse au retour de Discord', () => {
  it('perd le refus une fois qu’il est dit, et garde le reste', async () => {
    const auth = fakeAuth(null);
    auth.currentUser.mockRejectedValue(new SignInFailed('access_denied'));

    openSite('/login?error=access_denied&error_description=non&essai=1', { auth });

    expect(await screen.findByRole('alert')).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByTestId('address').textContent).toBe('/login?essai=1');
    });
  });

  it('perd le code une fois la connexion terminée', async () => {
    openSite('/login?code=abc', {
      auth: fakeAuth({ accountId: 'u-1', name: 'Lanterne', role: 'member', adminExpired: false }),
    });

    await screen.findByText('Connecté en tant que Lanterne.');

    await waitFor(() => {
      expect(screen.getByTestId('address').textContent).toBe('/login');
    });
  });

  it('garde le code tant que la bibliothèque de connexion ne l’a pas lu', async () => {
    openSite('/login?code=abc', { auth: fakeAuth('fails') });

    await screen.findByRole('alert');
    // Le temps qu'un nettoyage à tort ait eu lieu.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(screen.getByTestId('address').textContent).toBe('/login?code=abc');
  });

  // Le vrai montage de `main.tsx` : React affiche deux fois, l'adresse est celle du navigateur.
  it('ne garde rien du refus dans le navigateur, sans entrée d’historique en plus', async () => {
    window.history.replaceState(null, '', '/login#error=access_denied&error_code=x');
    const entries = window.history.length;
    const auth = lazyAuthSource(() =>
      Promise.resolve(
        supabaseSession({ api: 'http://api.invalid', key: 'cle', organizationSlug: 'arrakis' })
          .auth,
      ),
    );

    render(
      <StrictMode>
        <BrowserRouter>
          <I18nProvider>
            <DataProvider source={inMemorySource({})} auth={auth} admin={REFUSED}>
              <App />
            </DataProvider>
          </I18nProvider>
        </BrowserRouter>
      </StrictMode>,
    );

    expect(await screen.findByRole('alert')).toBeTruthy();
    await waitFor(() => {
      expect(window.location.href).toBe(`${window.location.origin}/login`);
    });
    expect(window.history.length).toBe(entries);
    window.history.replaceState(null, '', '/');
  });
});
