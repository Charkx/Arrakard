import { LOCAL_DATABASE_URL } from '#infrastructure/local.ts';
import { readFollowedChannels } from '#infrastructure/read.ts';
import { removeOrganization } from '#support/infrastructure/organizations.ts';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** L'Edge Function du direct, sur l'API locale (`pnpm db:start`), sans clé Twitch. */
const FUNCTION = 'http://127.0.0.1:54321/functions/v1/live-status';
const SLUG = 'essai-fonction-direct';
const EMPTY_SLUG = 'essai-fonction-direct-vide';
const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });

async function reset(): Promise<void> {
  await removeOrganization(sql, SLUG);
  await removeOrganization(sql, EMPTY_SLUG);
}

beforeAll(async () => {
  await reset();
  await sql`
    insert into organizations (slug, name)
    values (${SLUG}, 'Deux chaînes'), (${EMPTY_SLUG}, 'Sans chaîne')`;
  await sql`
    insert into followed_channels (organization_id, login, position)
    select o.id, c.login, c.position
    from organizations o, (values ('un', 2), ('deux', 1)) as c (login, position)
    where o.slug = ${SLUG}`;
});

afterAll(async () => {
  await reset();
  await sql.end();
});

/** Demande comme le site : sans connexion, sans clé publique, sans en-tête. */
const ask = (slug: string) => fetch(`${FUNCTION}?organization=${slug}`);

describe('la fonction live-status', () => {
  it('lit les chaînes suivies dans l’ordre, celles de cette organisation seulement', async () => {
    expect(await readFollowedChannels(sql, SLUG)).toEqual(['deux', 'un']);
    expect(await readFollowedChannels(sql, EMPTY_SLUG)).toEqual([]);
  });

  it.each([
    ['sans chaîne suivie', EMPTY_SLUG],
    ['inconnue', 'organisation-inconnue'],
  ])('dit « personne » pour une organisation %s, sans clé Twitch', async (_case, slug) => {
    const response = await ask(slug);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ live: null });
  });

  it('sans clé Twitch, répond 503 sans dire pourquoi', async () => {
    const response = await ask(SLUG);

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'twitch_unavailable' });
  });
});
