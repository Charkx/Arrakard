import { describe, expect, it, vi } from 'vitest';
import { lazyAuthSource, type AuthSource } from '#src/data/auth-source.ts';

describe('lazyAuthSource', () => {
  it('ne charge la connexion qu’au premier usage, et une seule fois', async () => {
    const real: AuthSource = {
      currentUser: () => Promise.resolve({ name: 'Kinox', role: 'admin', adminExpired: false }),
      signIn: () => Promise.resolve(),
      signOut: () => Promise.resolve(),
    };
    const load = vi.fn(() => Promise.resolve(real));
    const auth = lazyAuthSource(load);

    expect(load).not.toHaveBeenCalled();
    expect(await auth.currentUser()).toEqual({ name: 'Kinox', role: 'admin', adminExpired: false });
    await auth.signIn();
    await auth.signOut();
    expect(load).toHaveBeenCalledOnce();
  });

  it('recharge la connexion après un échec, au lieu de garder l’échec', async () => {
    const real: AuthSource = {
      currentUser: () => Promise.resolve(null),
      signIn: () => Promise.resolve(),
      signOut: () => Promise.resolve(),
    };
    const load = vi
      .fn<() => Promise<AuthSource>>()
      .mockRejectedValueOnce(new Error('réseau coupé'))
      .mockResolvedValue(real);
    const auth = lazyAuthSource(load);
    await expect(auth.currentUser()).rejects.toThrow('réseau coupé');

    const user = await auth.currentUser();

    expect(user).toBeNull();
  });
});
