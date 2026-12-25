import { afterEach, describe, expect, it, vi } from 'vitest';
import { twitchChannels, twitchStreams, type TwitchKey } from '#infrastructure/twitch.ts';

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

/** Un faux Twitch dont on choisit chaque réponse, avec une horloge à la main. */
function streaming({
  token = (n: number) => Response.json({ access_token: `jeton-${String(n)}`, expires_in: 3_600 }),
  streams = () => Response.json({ data: [] }),
}: {
  token?: (n: number) => Response;
  streams?: (n: number) => Response;
} = {}) {
  const asked = { tokens: 0, streams: [] as Request[] };
  let now = 0;
  const directory = twitchStreams(
    KEY,
    (input, init) => {
      const request = new Request(input, init);
      if (request.url.startsWith('https://id.twitch.tv/')) {
        return Promise.resolve(token(++asked.tokens));
      }
      asked.streams.push(request);
      return Promise.resolve(streams(asked.streams.length));
    },
    () => now,
  );
  return {
    directory,
    asked,
    wait: (seconds: number) => {
      now += seconds * 1000;
    },
  };
}

const aStream = (overrides: object = {}) => ({
  id: '1',
  user_login: 'phares_tv',
  user_name: 'Phares_TV',
  type: 'live',
  title: 'Finale',
  ...overrides,
});

describe('demander à Twitch qui est en direct', () => {
  it('demande toutes les chaînes d’un coup, et rend celles qui diffusent avec leur titre', async () => {
    const { directory, asked } = streaming({
      streams: () => Response.json({ data: [aStream()], pagination: {} }),
    });

    expect(await directory.liveAmong(['arrakis_esport', 'phares_tv'])).toEqual([
      { channel: 'phares_tv', title: 'Finale' },
    ]);
    // `first` : sans lui, Twitch ne rend que vingt chaînes.
    expect(asked.streams.map(({ url }) => url)).toEqual([
      'https://api.twitch.tv/helix/streams?first=100&user_login=arrakis_esport&user_login=phares_tv',
    ]);
  });

  it('ne demande que les cent premières chaînes, le plus que Twitch accepte', async () => {
    const { directory, asked } = streaming();

    await directory.liveAmong(Array.from({ length: 101 }, (_, i) => `c${String(i)}`));

    const logins = new URL(asked.streams[0]?.url ?? '').searchParams.getAll('user_login');
    expect(logins).toHaveLength(100);
    expect(logins.at(-1)).toBe('c99');
  });

  it('ne prend pas pour un direct une diffusion que Twitch dit en erreur', async () => {
    const { directory } = streaming({
      streams: () => Response.json({ data: [aStream({ type: '' })] }),
    });

    expect(await directory.liveAmong(['phares_tv'])).toEqual([]);
  });

  it('borne le titre, écrit par un tiers, sans couper un émoji', async () => {
    const { directory } = streaming({
      streams: () => Response.json({ data: [aStream({ title: ` ${'🏆'.repeat(200)}` })] }),
    });

    const [stream] = await directory.liveAmong(['phares_tv']);

    expect(stream?.title).toBe('🏆'.repeat(140));
  });

  it('garde son jeton d’une demande à l’autre, et en prend un autre avant qu’il expire', async () => {
    const { directory, asked, wait } = streaming();
    await directory.liveAmong(['un']);

    wait(3_500);
    await directory.liveAmong(['un']);
    expect(asked.tokens).toBe(1);

    wait(60);
    await directory.liveAmong(['un']);
    expect(asked.tokens).toBe(2);
    expect(asked.streams.at(-1)?.headers.get('Authorization')).toBe('Bearer jeton-2');
  });

  it('quand Twitch refuse le jeton gardé, en prend un autre et redemande', async () => {
    const { directory, asked } = streaming({
      streams: (n) =>
        n === 2 ? new Response(null, { status: 401 }) : Response.json({ data: [aStream()] }),
    });
    await directory.liveAmong(['phares_tv']);

    expect(await directory.liveAmong(['phares_tv'])).toHaveLength(1);
    expect(asked.tokens).toBe(2);
    expect(asked.streams).toHaveLength(3);
  });

  it('ne redemande qu’une fois si Twitch refuse aussi le nouveau jeton', async () => {
    const { directory, asked } = streaming({ streams: () => new Response(null, { status: 401 }) });

    await expect(directory.liveAmong(['un'])).rejects.toMatchObject({
      reason: 'twitch_unavailable',
      message: 'Twitch a répondu 401.',
    });
    expect(asked.tokens).toBe(2);
    expect(asked.streams).toHaveLength(2);
  });
});
