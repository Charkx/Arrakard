import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  lazyAuthSource,
  SignInFailed,
  type AuthSource,
  type MyCard,
  type SignedInUser,
} from '#src/data/auth-source.ts';
import { NOBODY, openSite } from '#support/render.tsx';

const ZEPHYR: MyCard = {
  playerId: 'p-zephyr',
  nickname: 'Zéphyr',
  seasonRating: { rating: 83, tier: 'gold' },
};
const MEMBER: SignedInUser = {
  accountId: 'u-1',
  name: 'Kinox',
  role: 'member',
  adminExpired: false,
};
const ADMIN: SignedInUser = { ...MEMBER, role: 'admin' };

/** Une connexion simulée dont la session est déjà enregistrée dans le navigateur. */
function savedAuth(overrides: Partial<AuthSource> = {}) {
  return {
    ...NOBODY,
    hasSavedSession: () => true,
    currentUser: vi.fn(() => Promise.resolve<SignedInUser | null>(MEMBER)),
    myCard: vi.fn(() => Promise.resolve<MyCard | null>(ZEPHYR)),
    signOut: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
}

/** Une réponse que le test donne quand il veut. */
function pending<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

/** Discord renvoie un refus, annoncé une seule fois ; ensuite, voici l'état réel. */
const refusedReturnThen = (user: SignedInUser | null) =>
  vi
    .fn<() => Promise<SignedInUser | null>>()
    .mockRejectedValueOnce(new SignInFailed('access_denied'))
    .mockResolvedValue(user);

/** La barre du haut : le premier en-tête de la page. */
const barElement = () => screen.getAllByRole('banner')[0] ?? document.body;
const bar = () => within(barElement());
const menuButton = () => bar().findByRole('button', { name: 'Menu du compte' });
const menuItems = () =>
  within(bar().getByRole('list', { name: 'Menu du compte' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);
const isMenuOpen = () => bar().queryByRole('list', { name: 'Menu du compte' }) !== null;

/** Ouvre le site et le menu du compte, le focus sur son bouton comme après un vrai clic. */
async function openMenu(auth: AuthSource, address = '/leaderboard') {
  openSite(address, { auth });
  const button = await menuButton();
  button.focus();
  fireEvent.click(button);
  return button;
}

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('la barre d’un visiteur', () => {
  it('propose de se connecter sans charger la connexion ni appeler le réseau', async () => {
    const load = vi.fn(() => Promise.reject<AuthSource>(new Error('ne doit pas être chargée')));
    const fetched = vi.spyOn(globalThis, 'fetch');

    openSite('/how-it-works', { auth: lazyAuthSource(load) });
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(bar().getByRole('link', { name: 'Se connecter' }).getAttribute('href')).toBe('/login');
    expect(load).not.toHaveBeenCalled();
    expect(fetched).not.toHaveBeenCalled();
  });

  it('« Se connecter » se dit page courante sur la page de connexion, et nulle part ailleurs', () => {
    const current = () =>
      bar().getByRole('link', { name: 'Se connecter' }).getAttribute('aria-current');

    openSite('/how-it-works', {});
    expect(current()).toBeNull();
    cleanup();

    openSite('/login', {});
    expect(current()).toBe('page');
  });

  it('charge la connexion dès qu’une session est enregistrée dans le navigateur', async () => {
    localStorage.setItem('arrakis_auth', '{}');
    const load = vi.fn(() => Promise.resolve<AuthSource>(savedAuth()));

    openSite('/how-it-works', { auth: lazyAuthSource(load) });

    expect(await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' })).toBeTruthy();
    expect(load).toHaveBeenCalledOnce();
  });
});

describe('la pastille « ma carte »', () => {
  it('montre le pseudo et la note, à la couleur du palier, et mène à sa carte', async () => {
    openSite('/leaderboard', { auth: savedAuth() });

    const pill = await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' });
    expect(within(pill).getByText('Zéphyr')).toBeTruthy();
    expect(within(pill).getByText('83')).toBeTruthy();
    expect(pill.className).toContain('account-pill--gold');
    fireEvent.click(pill);

    expect(screen.getByTestId('address').textContent).toBe('/player/p-zephyr');
    expect(bar().queryByRole('link', { name: 'Se connecter' })).toBeNull();
  });

  it('montre le pseudo sans note quand le joueur n’a pas joué cette saison', async () => {
    const auth = savedAuth({ myCard: () => Promise.resolve({ ...ZEPHYR, seasonRating: null }) });
    openSite('/leaderboard', { auth });

    const pill = await bar().findByRole('link', { name: 'Ma carte : Zéphyr' });

    expect(pill.getAttribute('href')).toBe('/player/p-zephyr');
    expect(pill.textContent).toBe('ZÉZéphyr');
  });

  it('dit qu’aucune carte n’est liée, sans note, et mène à la page du compte', async () => {
    const auth = savedAuth({ myCard: () => Promise.resolve(null) });
    await openMenu(auth);

    const pill = await bar().findByRole('link', { name: 'Kinox : pas de carte liée' });

    expect(within(pill).getByText('Pas de carte liée')).toBeTruthy();
    expect(pill.getAttribute('href')).toBe('/login');
    expect(menuItems()).toEqual(['Se déconnecter']);
    expect(bar().getByText(/Un admin peut lier ta carte/)).toBeTruthy();
  });

  it('garde le menu sans parler de carte quand la lecture de la carte échoue', async () => {
    const auth = savedAuth({
      currentUser: () => Promise.resolve(ADMIN),
      myCard: () => Promise.reject(new Error('fonction absente')),
    });
    await openMenu(auth);

    expect((await bar().findByRole('link', { name: 'Kinox' })).getAttribute('href')).toBe('/login');
    expect(menuItems()).toEqual(['Admin', 'Se déconnecter']);
    expect(screen.queryByText(/carte liée|lier ta carte/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('nomme le compte même si Discord n’a pas donné de nom', async () => {
    const auth = savedAuth({
      currentUser: () => Promise.resolve({ ...MEMBER, name: '' }),
      myCard: () => Promise.reject(new Error('fonction absente')),
    });
    openSite('/leaderboard', { auth });

    expect(await bar().findByRole('link', { name: 'Mon compte' })).toBeTruthy();
  });
});

describe('la barre pendant le chargement', () => {
  it('n’affiche pas « Se connecter » à qui a une session', async () => {
    const user = pending<SignedInUser | null>();
    openSite('/leaderboard', { auth: savedAuth({ currentUser: () => user.promise }) });

    expect(bar().queryByRole('link', { name: 'Se connecter' })).toBeNull();
    user.resolve(MEMBER);

    expect(await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' })).toBeTruthy();
  });

  it('n’affiche pas « Se connecter » pendant que le retour de Discord se termine', async () => {
    const user = pending<SignedInUser | null>();
    const auth = savedAuth({ hasSavedSession: () => false, currentUser: () => user.promise });
    openSite('/login?code=abc', { auth });

    expect(bar().queryByRole('link', { name: 'Se connecter' })).toBeNull();
    user.resolve(MEMBER);

    expect(await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' })).toBeTruthy();
  });

  it('propose le menu sans attendre la carte', async () => {
    const auth = savedAuth({ myCard: () => pending<MyCard | null>().promise });

    await openMenu(auth);

    expect(menuItems()).toEqual(['Se déconnecter']);
    expect(screen.queryByText(/carte liée|lier ta carte/)).toBeNull();
  });

  it('propose de se connecter quand la session enregistrée n’est plus valable', async () => {
    openSite('/leaderboard', { auth: savedAuth({ currentUser: () => Promise.resolve(null) }) });

    expect(await bar().findByRole('link', { name: 'Se connecter' })).toBeTruthy();
  });

  it('mène à la page du compte quand la session ne peut pas être vérifiée', async () => {
    const auth = savedAuth({ currentUser: () => Promise.reject(new Error('réseau coupé')) });
    openSite('/leaderboard', { auth });

    const link = await bar().findByRole('link', { name: 'Mon compte' });

    expect(link.getAttribute('href')).toBe('/login');
  });
});

describe('le menu du compte', () => {
  it('est fermé au départ, et son bouton dit s’il est ouvert', async () => {
    openSite('/leaderboard', { auth: savedAuth() });
    const button = await menuButton();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(isMenuOpen()).toBe(false);

    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(isMenuOpen()).toBe(true);

    fireEvent.click(button);
    expect(isMenuOpen()).toBe(false);
  });

  it('ne montre pas « Admin » à un membre', async () => {
    await openMenu(savedAuth());
    await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' });

    expect(menuItems()).toEqual(['Ma carte', 'Se déconnecter']);
  });

  it('mène un admin à l’espace admin, puis se ferme', async () => {
    const button = await openMenu(savedAuth({ currentUser: () => Promise.resolve(ADMIN) }));
    await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' });
    expect(menuItems()).toEqual(['Ma carte', 'Admin', 'Se déconnecter']);

    fireEvent.click(bar().getByRole('link', { name: 'Admin' }));

    expect(screen.getByTestId('address').textContent).toBe('/admin');
    expect(isMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(button);
  });

  it('envoie un admin à revérifier vers la connexion, sans lui promettre l’espace admin', async () => {
    const expired = { ...ADMIN, adminExpired: true };
    await openMenu(savedAuth({ currentUser: () => Promise.resolve(expired) }));

    expect(bar().queryByRole('link', { name: 'Admin' })).toBeNull();
    fireEvent.click(bar().getByRole('link', { name: 'Revérifier mes droits d’admin' }));

    expect(screen.getByTestId('address').textContent).toBe('/login');
    expect(await screen.findByText(/pas été revérifiés depuis 7 jours/)).toBeTruthy();
  });

  it('se ferme avec Échap, et le focus revient au bouton', async () => {
    const button = await openMenu(savedAuth());
    bar().getByRole('button', { name: 'Se déconnecter' }).focus();

    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

    expect(isMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(button);
  });

  it('se ferme au clic dehors, et le focus revient au bouton', async () => {
    const button = await openMenu(savedAuth());
    button.blur();

    fireEvent.pointerUp(screen.getByRole('heading', { level: 1 }));

    expect(isMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(button);
  });

  it('se ferme sans reprendre le focus à l’élément qu’on vient de choisir dehors', async () => {
    await openMenu(savedAuth());
    const outside = bar().getByRole('link', { name: 'Arrakard, accueil' });

    act(() => {
      outside.focus();
    });
    fireEvent.pointerUp(outside);

    expect(isMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(outside);
  });

  it('se ferme quand on choisit la pastille, qui reste affichée avec la barre', async () => {
    await openMenu(savedAuth());

    fireEvent.click(await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' }));

    expect(screen.getByTestId('address').textContent).toBe('/player/p-zephyr');
    expect(isMenuOpen()).toBe(false);
  });

  it('se ferme quand le focus le quitte au clavier', async () => {
    await openMenu(savedAuth());

    act(() => {
      bar().getByRole('link', { name: 'Arrakard, accueil' }).focus();
    });

    expect(isMenuOpen()).toBe(false);
  });

  it('se parcourt au clavier dans l’ordre où il se lit, par de vrais liens et boutons', async () => {
    const button = await openMenu(savedAuth({ currentUser: () => Promise.resolve(ADMIN) }));
    await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' });

    const focusable = [...barElement().querySelectorAll<HTMLElement>('a, button')];
    const next = focusable.slice(focusable.indexOf(button) + 1);

    expect(next.map((element) => element.textContent)).toEqual([
      'Ma carte',
      'Admin',
      'Se déconnecter',
    ]);
    expect(next.every((element) => element.tabIndex === 0)).toBe(true);
  });
});

describe('la déconnexion depuis le menu', () => {
  it('remet « Se connecter » dans la barre, et lui donne le focus', async () => {
    const auth = savedAuth();
    await openMenu(auth);

    fireEvent.click(bar().getByRole('button', { name: 'Se déconnecter' }));

    const signIn = await bar().findByRole('link', { name: 'Se connecter' });
    expect(auth.signOut).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(document.activeElement).toBe(signIn);
    });
    expect(screen.getByTestId('address').textContent).toBe('/leaderboard');
  });

  it('dit son échec, garde le compte et laisse réessayer', async () => {
    const signOut = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('réseau coupé'))
      .mockResolvedValue();
    const button = await openMenu(savedAuth({ signOut }));

    fireEvent.click(bar().getByRole('button', { name: 'Se déconnecter' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'La déconnexion a échoué. Réessaie.',
    );
    expect(isMenuOpen()).toBe(false);
    fireEvent.click(button);
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(bar().getByRole('button', { name: 'Se déconnecter' }));
    expect(await bar().findByRole('link', { name: 'Se connecter' })).toBeTruthy();
  });

  it('retire le message d’échec quand on choisit la pastille', async () => {
    await openMenu(savedAuth({ signOut: () => Promise.reject(new Error('réseau coupé')) }));
    const pill = await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' });
    fireEvent.click(bar().getByRole('button', { name: 'Se déconnecter' }));
    await screen.findByRole('alert');

    fireEvent.click(pill);

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('quitte l’espace admin, dont la page ne doit pas rester affichée', async () => {
    await openMenu(savedAuth({ currentUser: () => Promise.resolve(ADMIN) }), '/admin');

    fireEvent.click(bar().getByRole('button', { name: 'Se déconnecter' }));

    await waitFor(() => {
      expect(screen.getByTestId('address').textContent).toBe('/login');
    });
  });
});

describe('la barre et la page de connexion', () => {
  it('se mettent d’accord quand on se déconnecte sur la page', async () => {
    openSite('/login', { auth: savedAuth() });
    await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' });

    fireEvent.click(await screen.findByRole('button', { name: 'Se déconnecter' }));

    expect(await bar().findByRole('link', { name: 'Se connecter' })).toBeTruthy();
  });

  it('se mettent d’accord quand on se déconnecte depuis la barre', async () => {
    let signedIn = true;
    const auth = savedAuth({
      currentUser: () => Promise.resolve(signedIn ? MEMBER : null),
      signOut: () => {
        signedIn = false;
        return Promise.resolve();
      },
    });
    await openMenu(auth, '/login');
    await screen.findByText('Connecté en tant que Kinox.');

    fireEvent.click(
      within(bar().getByRole('list', { name: 'Menu du compte' })).getByRole('button', {
        name: 'Se déconnecter',
      }),
    );

    expect(await screen.findByRole('button', { name: 'Se connecter avec Discord' })).toBeTruthy();
    expect(screen.queryByText('Connecté en tant que Kinox.')).toBeNull();
  });

  it('montrent le compte dès que la connexion se termine, sans recharger', async () => {
    openSite('/login', { auth: savedAuth({ hasSavedSession: () => false }) });

    expect(await screen.findByText('Connecté en tant que Kinox.')).toBeTruthy();
    expect(await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' })).toBeTruthy();
  });

  // `currentUser()` n'annonce l'échec qu'une fois : la barre, qui lit aussi la
  // session, ne doit pas le garder pour elle.
  it('disent chacune sa part d’un retour de Discord refusé : l’échec, et la session qui vaut encore', async () => {
    const currentUser = refusedReturnThen({ ...ADMIN, adminExpired: true });

    openSite('/login?error=access_denied', { auth: savedAuth({ currentUser }) });

    expect((await screen.findByRole('alert')).textContent).toBe('La connexion a échoué.');
    expect(await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' })).toBeTruthy();
    expect(await menuButton()).toBeTruthy();
    expect(screen.getByText(/pas été revérifiés depuis 7 jours/)).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByTestId('address').textContent).toBe('/login');
    });
  });

  it('ne redisent pas l’échec du retour à la visite suivante', async () => {
    const auth = savedAuth({
      currentUser: refusedReturnThen(MEMBER),
      myCard: () => Promise.resolve(null),
    });
    openSite('/login?error=access_denied', { auth });
    await screen.findByRole('alert');
    // Sans carte, la pastille mène à la page de connexion.
    const pill = await bar().findByRole('link', { name: 'Kinox : pas de carte liée' });

    fireEvent.click(bar().getByRole('link', { name: 'Arrakard, accueil' }));
    fireEvent.click(pill);

    expect(await screen.findByText('Connecté en tant que Kinox.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('proposent de se connecter après un retour refusé sans session', async () => {
    const auth = savedAuth({ hasSavedSession: () => false, currentUser: refusedReturnThen(null) });

    openSite('/login?error=access_denied', { auth });

    expect((await screen.findByRole('alert')).textContent).toBe('La connexion a échoué.');
    expect(await screen.findByRole('button', { name: 'Se connecter avec Discord' })).toBeTruthy();
    expect(bar().getByRole('link', { name: 'Se connecter' })).toBeTruthy();
  });

  it('dit sur la page que la déconnexion a échoué', async () => {
    const auth = savedAuth({ signOut: () => Promise.reject(new Error('réseau coupé')) });
    openSite('/login', { auth });

    fireEvent.click(await screen.findByRole('button', { name: 'Se déconnecter' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'La déconnexion a échoué. Réessaie.',
    );
    expect(screen.getByText('Connecté en tant que Kinox.')).toBeTruthy();
  });

  it('ne gardent pas la carte d’un autre compte, connecté depuis dans un autre onglet', async () => {
    const other = { ...MEMBER, accountId: 'u-2', name: 'Brise' };
    const currentUser = vi
      .fn<() => Promise<SignedInUser | null>>()
      .mockResolvedValueOnce({ ...ADMIN, adminExpired: true })
      .mockResolvedValue(other);
    const myCard = vi
      .fn<() => Promise<MyCard | null>>()
      .mockResolvedValueOnce(ZEPHYR)
      .mockReturnValue(pending<MyCard | null>().promise);
    await openMenu(savedAuth({ currentUser, myCard }));
    await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' });
    // La page de connexion relit le compte.
    fireEvent.click(bar().getByRole('link', { name: 'Revérifier mes droits d’admin' }));

    expect(await screen.findByText('Connecté en tant que Brise.')).toBeTruthy();
    expect(bar().queryByRole('link', { name: 'Ma carte : Zéphyr 83' })).toBeNull();
  });

  it('gardent la carte affichée pendant que le même compte est relu', async () => {
    const myCard = vi
      .fn<() => Promise<MyCard | null>>()
      .mockResolvedValueOnce(ZEPHYR)
      .mockReturnValue(pending<MyCard | null>().promise);
    const expired = { ...ADMIN, adminExpired: true };
    await openMenu(savedAuth({ currentUser: () => Promise.resolve(expired), myCard }));
    await bar().findByRole('link', { name: 'Ma carte : Zéphyr 83' });

    fireEvent.click(bar().getByRole('link', { name: 'Revérifier mes droits d’admin' }));

    await screen.findByText('Connecté en tant que Kinox.');
    await waitFor(() => {
      expect(myCard).toHaveBeenCalledTimes(2);
    });
    expect(bar().getByRole('link', { name: 'Ma carte : Zéphyr 83' })).toBeTruthy();
  });

  it('oublie une lecture du compte encore en route quand on s’est déconnecté', async () => {
    const late = pending<SignedInUser | null>();
    const currentUser = vi
      .fn<() => Promise<SignedInUser | null>>()
      .mockResolvedValueOnce(MEMBER)
      .mockReturnValue(late.promise);
    openSite('/leaderboard', {
      auth: savedAuth({ currentUser, myCard: () => Promise.resolve(null) }),
    });
    // Sans carte, la pastille mène à la page du compte, qui relit la session.
    fireEvent.click(await bar().findByRole('link', { name: 'Kinox : pas de carte liée' }));
    await waitFor(() => {
      expect(currentUser).toHaveBeenCalledTimes(2);
    });
    fireEvent.click(await menuButton());
    fireEvent.click(
      within(bar().getByRole('list', { name: 'Menu du compte' })).getByRole('button', {
        name: 'Se déconnecter',
      }),
    );
    await bar().findByRole('link', { name: 'Se connecter' });

    late.resolve(MEMBER);
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(bar().getByRole('link', { name: 'Se connecter' })).toBeTruthy();
  });
});
