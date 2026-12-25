import { afterEach, describe, expect, it, vi } from 'vitest';
import { twitchChannels, type TwitchKey } from '#infrastructure/twitch.ts';

const KEY: TwitchKey = { clientId: 'id-public', clientSecret: 'cle-tres-secrete' };
const TOKEN = 'jeton-d-application';

afterEach(() => {
  vi.restoreAllMocks();
});

/** Un faux Twitch, qui note ce qu'il reçoit : il donne un jeton, puis répond ceci sur la chaîne. */
function answering({
  token = () => Response.json({ access_token: TOKEN, expires_in: 5_000_000, token_type: 'bearer' }),
  users = () => Response.json({ data: [{ id: '42', login: 'arrakis_esport' }] }),
  key = KEY,
}: {
  token?: () => Response;
  users?: () => Response;
  key?: TwitchKey;
} = {}) {
  const requests: Request[] = [];
  const channels = twitchChannels(key, (input, init) => {
    const request = new Request(input, init);
    requests.push(request);
    return Promise.resolve(request.url.startsWith('https://id.twitch.tv/') ? token() : users());
  });
  return { channels, requests };
}

describe('demander une chaîne à Twitch', () => {
  it('obtient un jeton avec la clé, puis demande la chaîne avec ce jeton', async () => {
    const { channels, requests } = answering();

    expect(await channels.exists('arrakis_esport')).toBe(true);

    const [token, users] = requests;
    expect(requests).toHaveLength(2);
    expect(token?.method).toBe('POST');
    // La clé voyage dans le corps : une adresse finit dans les journaux.
    expect(token?.url).toBe('https://id.twitch.tv/oauth2/token');
    expect(Object.fromEntries(new URLSearchParams(await token?.text()))).toEqual({
      client_id: 'id-public',
      client_secret: 'cle-tres-secrete',
      grant_type: 'client_credentials',
    });
    expect(users?.url).toBe('https://api.twitch.tv/helix/users?login=arrakis_esport');
    expect(users?.headers.get('Client-Id')).toBe('id-public');
    expect(users?.headers.get('Authorization')).toBe(`Bearer ${TOKEN}`);
  });

  it('ne trouve pas une chaîne inconnue : Twitch rend une liste vide', async () => {
    const { channels } = answering({ users: () => Response.json({ data: [] }) });

    expect(await channels.exists('personne')).toBe(false);
  });

  it.each([
    ['l’identifiant', { ...KEY, clientId: undefined }],
    ['le secret', { ...KEY, clientSecret: undefined }],
    ['un secret vide', { ...KEY, clientSecret: '' }],
  ])('sans clé complète (%s), échoue sans appeler Twitch', async (_case, key) => {
    const { channels, requests } = answering({ key });

    await expect(channels.exists('arrakis_esport')).rejects.toMatchObject({
      reason: 'twitch_unavailable',
      message: 'La clé Twitch n’est pas installée sur le serveur.',
    });
    expect(requests).toEqual([]);
  });

  it.each([400, 401, 403])('dit que Twitch refuse la clé (%i)', async (status) => {
    const { channels, requests } = answering({
      token: () => Response.json({ status, message: 'invalid client secret' }, { status }),
    });

    await expect(channels.exists('arrakis_esport')).rejects.toMatchObject({
      reason: 'twitch_unavailable',
      message: 'Twitch refuse la clé installée sur le serveur.',
    });
    expect(requests).toHaveLength(1);
  });

  it.each([
    ['le jeton', { token: () => new Response(null, { status: 503 }) }],
    ['la chaîne', { users: () => new Response(null, { status: 503 }) }],
  ])(
    'une panne de Twitch en demandant %s est un échec, pas une chaîne inconnue',
    async (_case, twitch) => {
      await expect(answering(twitch).channels.exists('arrakis_esport')).rejects.toMatchObject({
        reason: 'twitch_unavailable',
        message: 'Twitch a répondu 503.',
      });
    },
  );

  it.each([
    ['du texte', { users: () => new Response('<html>') }],
    ['un autre format', { users: () => Response.json({ erreur: true }) }],
    ['un jeton absent', { token: () => Response.json({}) }],
  ])('une réponse illisible (%s) est un échec', async (_case, twitch) => {
    await expect(answering(twitch).channels.exists('arrakis_esport')).rejects.toMatchObject({
      reason: 'twitch_unavailable',
      message: 'La réponse de Twitch est illisible.',
    });
  });

  it('attend trois secondes au plus, jeton compris', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
    const channels = twitchChannels(KEY, (_input, init) => {
      init?.signal?.throwIfAborted();
      return Promise.resolve(Response.json({ access_token: TOKEN }));
    });

    await expect(channels.exists('arrakis_esport')).rejects.toMatchObject({
      message: 'Twitch ne répond pas.',
    });
    expect(timeout.mock.calls).toEqual([[3_000]]);
  });

  it('un échec ne cite jamais la clé ni le jeton', async () => {
    const channels = twitchChannels(KEY, () =>
      Promise.reject(new TypeError(`error sending request (${KEY.clientSecret ?? ''}, ${TOKEN})`)),
    );

    const failure = (await channels
      .exists('arrakis_esport')
      .catch((error: unknown) => error)) as Error;

    expect(failure.message).toBe('Twitch ne répond pas.');
    expect(failure.cause).toBeUndefined();
  });
});
