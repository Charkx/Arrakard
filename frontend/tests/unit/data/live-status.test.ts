import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadLiveStatus } from '#src/data/live-status.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const CONFIG = { api: 'https://base.exemple', key: 'cle-publique', organizationSlug: 'arrakis' };

/** Une fonction `live-status` qui répond ceci. */
function answering(response: () => Response) {
  const fetched = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(response()));
  vi.stubGlobal('fetch', fetched);
  return fetched;
}

describe('demander qui est en direct', () => {
  it('rend chaque chaîne et le titre de sa diffusion', async () => {
    const live = [
      { channel: 'phares_tv', title: 'Finale' },
      { channel: 'marees_tv', title: '' },
    ];
    const fetched = answering(() => Response.json({ live }));

    expect(await loadLiveStatus(CONFIG)).toEqual(live);
    expect(fetched.mock.calls[0]?.[0]).toBe(
      'https://base.exemple/functions/v1/live-status?organization=arrakis',
    );
  });

  it('ne joint aucun en-tête : le navigateur n’a pas à demander la permission avant (CORS)', async () => {
    const fetched = answering(() => Response.json({ live: [] }));

    await loadLiveStatus(CONFIG);

    expect(fetched.mock.calls[0]?.[1]?.headers).toBeUndefined();
  });

  it('rend une liste vide quand personne n’est en direct', async () => {
    answering(() => Response.json({ live: [] }));

    expect(await loadLiveStatus(CONFIG)).toEqual([]);
  });

  it.each([
    ['la fonction n’est pas encore en ligne', () => new Response('Not Found', { status: 404 })],
    ['Twitch ne répond pas', () => Response.json({ error: 'x' }, { status: 503 })],
    ['la réponse n’est pas du JSON', () => new Response('<html>')],
    ['la réponse a une autre forme', () => Response.json({ live: [{ channel: 3 }] })],
    ['la réponse n’a pas de liste', () => Response.json({ live: null })],
    ['la réponse est vide', () => Response.json(null)],
  ])('échoue quand %s', async (_case, response) => {
    answering(response);

    await expect(loadLiveStatus(CONFIG)).rejects.toThrow();
  });

  it('n’attend pas plus de cinq secondes', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    answering(() => Response.json({ live: [] }));

    await loadLiveStatus(CONFIG);

    expect(timeout.mock.calls).toEqual([[5_000]]);
  });
});
