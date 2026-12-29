import { describe, expect, it } from 'vitest';
import { discordPhotos, storedPhotos } from '#infrastructure/photos.ts';

const PHOTO = {
  discordUserId: '900000000000000071',
  avatarHash: '0123456789abcdef0123456789abcdef',
};
const text = (value: string) => Array.from(value, (c) => c.charCodeAt(0));
/** Le début d'une image WebP, suivi d'autant d'octets. */
const webp = (more = 0) =>
  new Uint8Array([...text('RIFF'), 0, 0, 0, 0, ...text('WEBP'), ...new Uint8Array(more)]);

/** Un faux `fetch` qui note ce qu'on lui demande et donne cette réponse. */
function answering(answer: () => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn = (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    return Promise.resolve().then(answer);
  };
  return { fetchFn: fetchFn as typeof fetch, calls };
}

describe('la photo demandée à Discord', () => {
  it('vient du site d’images de Discord, en petit, sans suivre de renvoi', async () => {
    const { fetchFn, calls } = answering(() => new Response(webp()));

    expect(await discordPhotos(fetchFn).download(PHOTO)).toEqual(webp());

    expect(calls[0]?.url).toBe(
      `https://cdn.discordapp.com/avatars/${PHOTO.discordUserId}/${PHOTO.avatarHash}.webp?size=256`,
    );
    expect(calls[0]?.init.redirect).toBe('error');
    expect(calls[0]?.init.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    ['une erreur', () => new Response(null, { status: 404 })],
    ['une réponse vide', () => new Response(null)],
    [
      'autre chose qu’une image, même annoncé comme image',
      () => new Response('<html></html>', { headers: { 'Content-Type': 'image/webp' } }),
    ],
    ['une image trop lourde', () => new Response(webp(512 * 1024))],
    ['une panne', () => Promise.reject(new Error(`échec ${PHOTO.discordUserId}`))],
  ])('est refusée si Discord rend %s, sans citer le compte', async (_case, answer) => {
    const { fetchFn } = answering(answer);

    const error: unknown = await discordPhotos(fetchFn)
      .download(PHOTO)
      .then(() => 'aucune erreur', String);

    expect(error).toMatch(/^Error: Photo Discord/);
    expect(error).not.toContain(PHOTO.discordUserId);
  });
});

describe('le stockage des photos', () => {
  const storage = (fetchFn: typeof fetch, key: string | undefined = 'clé-serveur') =>
    storedPhotos({ supabaseUrl: 'https://base.test/', serviceKey: key }, fetchFn);

  it('donne à chaque image un nom neuf, tiré au hasard', () => {
    const files = storage(fetch);

    expect(files.newName()).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.webp$/);
    expect(files.newName()).not.toBe(files.newName());
  });

  it('dépose une image que les navigateurs gardent une heure', async () => {
    const { fetchFn, calls } = answering(() => new Response('{}'));

    await storage(fetchFn).put('a.webp', webp());

    expect(calls[0]?.url).toBe('https://base.test/storage/v1/object/player-photos/a.webp');
    expect(calls[0]?.init).toMatchObject({
      method: 'POST',
      headers: {
        Authorization: 'Bearer clé-serveur',
        'Content-Type': 'image/webp',
        'Cache-Control': 'max-age=3600',
      },
    });
  });

  it('supprime plusieurs images d’un coup', async () => {
    const { fetchFn, calls } = answering(() => new Response('[]'));

    await storage(fetchFn).remove(['a.webp', 'b.webp']);

    expect(calls[0]?.url).toBe('https://base.test/storage/v1/object/player-photos');
    expect(calls[0]?.init.method).toBe('DELETE');
    expect(calls[0]?.init.body).toBe('{"prefixes":["a.webp","b.webp"]}');
  });

  it('échoue si le stockage refuse', async () => {
    const { fetchFn } = answering(() => new Response(null, { status: 403 }));

    await expect(storage(fetchFn).remove(['a.webp'])).rejects.toThrow('403');
  });

  it('n’appelle pas le stockage si la clé du serveur manque', async () => {
    const { fetchFn, calls } = answering(() => new Response(null, { status: 200 }));

    await expect(
      storedPhotos({ supabaseUrl: 'https://base.test', serviceKey: undefined }, fetchFn).put(
        'a.webp',
        webp(),
      ),
    ).rejects.toThrow('SUPABASE_SERVICE_ROLE_KEY');
    expect(calls).toHaveLength(0);
  });
});
