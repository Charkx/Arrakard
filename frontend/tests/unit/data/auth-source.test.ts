import { afterEach, describe, expect, it, vi } from 'vitest';
import { lazyAuthSource, type AuthSource } from '#src/data/auth-source.ts';
import { NOBODY } from '#support/site-data.ts';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('lazyAuthSource', () => {
  it('ne charge la connexion qu’au premier usage, et une seule fois', async () => {
    const real: AuthSource = {
      ...NOBODY,
      currentUser: () =>
        Promise.resolve({ accountId: 'u-1', name: 'Kinox', role: 'admin', adminExpired: false }),
    };
    const load = vi.fn(() => Promise.resolve(real));
    const auth = lazyAuthSource(load);

    expect(load).not.toHaveBeenCalled();
    expect(await auth.currentUser()).toEqual({
      accountId: 'u-1',
      name: 'Kinox',
      role: 'admin',
      adminExpired: false,
    });
    await auth.signIn();
    await auth.myCard();
    await auth.myRegistration('e-1');
    await auth.register('e-1', 'TOP');
    await auth.unregister('e-1');
    await auth.customizeCard({ title: null });
    expect(await auth.changePhoto(false)).toBe('removed');
    await expect(auth.myCustomization()).rejects.toThrow('Aucune carte.');
    await auth.signOut();
    expect(load).toHaveBeenCalledOnce();
  });

  it('recharge la connexion après un échec, au lieu de garder l’échec', async () => {
    const load = vi
      .fn<() => Promise<AuthSource>>()
      .mockRejectedValueOnce(new Error('réseau coupé'))
      .mockResolvedValue(NOBODY);
    const auth = lazyAuthSource(load);
    await expect(auth.currentUser()).rejects.toThrow('réseau coupé');

    const user = await auth.currentUser();

    expect(user).toBeNull();
  });

  it('dit si une session est enregistrée sans charger la connexion ni lire son contenu', () => {
    const load = vi.fn(() => Promise.resolve(NOBODY));
    const read = vi.spyOn(Storage.prototype, 'getItem');
    const auth = lazyAuthSource(load);

    expect(auth.hasSavedSession()).toBe(false);
    localStorage.setItem('arrakis_auth', 'une session');
    expect(auth.hasSavedSession()).toBe(true);
    expect(load).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
  });

  it('ne trouve pas de session quand le navigateur refuse le stockage', () => {
    vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Stockage refusé', 'SecurityError');
    });

    expect(lazyAuthSource(() => Promise.resolve(NOBODY)).hasSavedSession()).toBe(false);

    vi.restoreAllMocks();
  });
});
