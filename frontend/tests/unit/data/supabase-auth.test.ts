import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lazyAuthSource } from '#src/data/auth-source.ts';
import { supabaseSession } from '#src/data/supabase-auth.ts';

// Ce que le site comprend de l'adresse de retour de Discord, sans joindre
// l'API. Le reste de la connexion se vérifie sur la base locale (`pnpm test:db`).
const CONFIG = { api: 'http://api.invalid', key: 'cle', organizationSlug: 'arrakis' };

/** Une session ouverte plus tôt, que l'API reconnaît, alors qu'elle refuse le nouveau code. */
function givenOldSession() {
  localStorage.setItem(
    'arrakis_auth',
    JSON.stringify({
      access_token: 'jeton',
      refresh_token: 'renouvellement',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: 'u-1', user_metadata: { name: 'Lanterne' } },
    }),
  );
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const { pathname } = new URL(input instanceof Request ? input.url : input);
      if (pathname.endsWith('/token')) {
        return Promise.resolve(Response.json({ msg: 'code refusé' }, { status: 400 }));
      }
      if (pathname.endsWith('/organization_members')) {
        return Promise.resolve(Response.json([{ role: 'member' }]));
      }
      return Promise.resolve(Response.json({ id: 'o-1' }));
    }),
  );
}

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

  it('dit l’échec une seule fois, puis l’état réel', async () => {
    window.history.replaceState(null, '', '/login?error=access_denied');
    const { auth } = supabaseSession(CONFIG);
    await expect(auth.currentUser()).rejects.toThrow('access_denied');

    const user = await auth.currentUser();

    expect(user).toBeNull();
  });

  it('dit le même échec aux deux affichages que React lance en développement', async () => {
    window.history.replaceState(null, '', '/login?error=access_denied');
    const auth = lazyAuthSource(() => Promise.resolve(supabaseSession(CONFIG).auth));

    const outcomes = await Promise.allSettled([auth.currentUser(), auth.currentUser()]);

    expect(outcomes.map(({ status }) => status)).toEqual(['rejected', 'rejected']);
  });

  it('est un échec quand son code est refusé, même si une ancienne session reste ouverte', async () => {
    givenOldSession();
    localStorage.setItem('arrakis_auth-code-verifier', JSON.stringify('verificateur'));
    window.history.replaceState(null, '', '/login?code=perime');
    const { auth } = supabaseSession(CONFIG);

    await expect(auth.currentUser()).rejects.toThrow('code refusé');

    expect(await auth.currentUser()).toEqual({
      accountId: 'u-1',
      name: 'Lanterne',
      role: 'member',
      adminExpired: false,
    });
  });

  it('ne trouve personne de connecté à une adresse ordinaire', async () => {
    window.history.replaceState(null, '', '/login');

    const { auth } = supabaseSession(CONFIG);

    expect(await auth.currentUser()).toBeNull();
  });
});

describe('ma carte', () => {
  /** L'API reconnaît la session, et répond ceci à la lecture de la carte. */
  function givenCardResponse(card: () => Response) {
    givenOldSession();
    const others = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request, init?: RequestInit) => {
        const { pathname } = new URL(input instanceof Request ? input.url : input);
        return pathname.endsWith('/rpc/my_card') ? Promise.resolve(card()) : others(input, init);
      }),
    );
  }

  it('est lue avec sa note et son palier de la saison active', async () => {
    givenCardResponse(() =>
      Response.json([{ player_id: 'p-1', nickname: 'Lanterne', rating: 83, tier: 'gold' }]),
    );

    const card = await supabaseSession(CONFIG).auth.myCard();

    expect(card).toEqual({
      playerId: 'p-1',
      nickname: 'Lanterne',
      seasonRating: { rating: 83, tier: 'gold' },
    });
  });

  it('n’a pas de note sans partie dans la saison active', async () => {
    givenCardResponse(() =>
      Response.json([{ player_id: 'p-1', nickname: 'Lanterne', rating: null, tier: null }]),
    );

    const card = await supabaseSession(CONFIG).auth.myCard();

    expect(card).toEqual({ playerId: 'p-1', nickname: 'Lanterne', seasonRating: null });
  });

  it('n’existe pas pour un compte qu’aucun admin n’a lié', async () => {
    givenCardResponse(() => Response.json([]));

    expect(await supabaseSession(CONFIG).auth.myCard()).toBeNull();
  });

  it('est un échec, et non une absence de carte, quand la base n’a pas encore la fonction', async () => {
    givenCardResponse(() =>
      Response.json({ code: 'PGRST202', message: 'fonction absente' }, { status: 404 }),
    );

    await expect(supabaseSession(CONFIG).auth.myCard()).rejects.toMatchObject({
      code: 'PGRST202',
    });
  });
});
