import { describe, expect, it } from 'vitest';
import { storedTeamLogos } from '#infrastructure/team-logos.ts';
import { anImage } from '#support/images.ts';

const TEAM = '20000000-0000-4000-8000-000000000001';

/** Le stockage des logos, et ce qu'on lui a demandé. */
function storage() {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn = (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    return Promise.resolve(new Response('{}'));
  };
  const files = storedTeamLogos(
    { supabaseUrl: 'https://base.test', serviceKey: 'clé-serveur' },
    fetchFn as typeof fetch,
  );
  return { files, calls };
}

describe('le stockage des logos', () => {
  it('range l’image sous son équipe, avec une extension qui dit son type', async () => {
    const { files } = storage();

    expect(await files.nameFor(TEAM, anImage('jpeg'), 'jpeg')).toMatch(
      new RegExp(`^${TEAM}/[0-9a-f]{32}\\.jpeg$`),
    );
  });

  it('donne le même nom à la même image, un autre à une autre', async () => {
    const { files } = storage();
    const name = (fill: number) => files.nameFor(TEAM, anImage('png', 32, fill), 'png');

    expect(await name(1)).toBe(await name(1));
    expect(await name(1)).not.toBe(await name(2));
  });

  it('la dépose avec son vrai type, et accepte de la déposer deux fois', async () => {
    const { files, calls } = storage();

    await files.put(`${TEAM}/a.png`, anImage('png'), 'png');

    expect(calls[0]?.url).toBe(`https://base.test/storage/v1/object/team-logos/${TEAM}/a.png`);
    expect(calls[0]?.init).toMatchObject({
      method: 'POST',
      headers: {
        'Content-Type': 'image/png',
        'x-upsert': 'true',
        'Cache-Control': 'max-age=31536000',
      },
    });
  });
});
