import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { supabaseSession } from '#src/data/supabase-auth.ts';

// Ce que le site comprend de l'adresse de retour de Discord, sans joindre
// l'API. Le reste de la connexion se vérifie sur la base locale (`pnpm test:db`).
const CONFIG = { api: 'http://api.invalid', key: 'cle', organizationSlug: 'arrakis' };

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new Error('réseau coupé'))),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
  localStorage.clear();
});

describe('le retour de Discord', () => {
  it.each(['?', '#'])(
    'est un échec quand l’adresse porte un refus après « %s »',
    async (separator) => {
      window.history.replaceState(null, '', `/login${separator}error=access_denied`);

      const { auth } = supabaseSession(CONFIG);

      await expect(auth.currentUser()).rejects.toThrow('access_denied');
    },
  );

  it('est un échec quand son code n’ouvre aucune session', async () => {
    window.history.replaceState(null, '', '/login?code=perime');

    const { auth } = supabaseSession(CONFIG);

    await expect(auth.currentUser()).rejects.toThrow('aucune session');
  });

  it('ne trouve personne de connecté à une adresse ordinaire', async () => {
    window.history.replaceState(null, '', '/login');

    const { auth } = supabaseSession(CONFIG);

    expect(await auth.currentUser()).toBeNull();
  });
});
