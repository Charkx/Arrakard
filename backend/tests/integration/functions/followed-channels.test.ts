import { V1_RATING_RULES } from '#domain/index.ts';
import { LOCAL_DATABASE_URL } from '#infrastructure/local.ts';
import { FIXTURE_ROWS } from '#support/application/fixture.ts';
import { callFunction, signUp, type SignedUp } from '#support/infrastructure/functions.ts';
import {
  createOrganization,
  removeOrganization,
  removeUsers,
} from '#support/infrastructure/organizations.ts';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** Les Edge Functions des chaînes suivies, sur l'API locale (`pnpm db:start`), sans clé Twitch. */
const SLUG = 'essai-fonction-chaines';
const USERS_DOMAIN = 'fonction-chaines.essai.local';
const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });

async function reset(): Promise<void> {
  await removeOrganization(sql, SLUG);
  await removeUsers(sql, USERS_DOMAIN);
}

let organizationId: string;
let admin: SignedUp;

const followed = async () =>
  (
    await sql<{ login: string }[]>`
      select login from followed_channels
      where organization_id = ${organizationId} order by position`
  ).map((row) => row.login);

beforeAll(async () => {
  await reset();
  organizationId = await createOrganization(sql, SLUG, V1_RATING_RULES, FIXTURE_ROWS);
  admin = await signUp(`admin@${USERS_DOMAIN}`);
  await sql`
    insert into organization_members (organization_id, user_id, role)
    values (${organizationId}, ${admin.id}, 'admin')`;
});

afterAll(async () => {
  await reset();
  await sql.end();
});

describe('les fonctions des chaînes suivies', () => {
  it.each([
    ['follow-channel', { channel: 'arrakis_esport' }],
    ['unfollow-channel', { login: 'arrakis_esport' }],
    ['reorder-followed-channels', { before: [], after: [] }],
  ])('%s refuse un visiteur sans connexion', async (name, input) => {
    const response = await callFunction(name, { organizationId, ...input });

    expect(response.status).toBe(401);
  });

  it('sans clé Twitch, l’ajout est refusé avec un message, et rien n’est écrit', async () => {
    const response = await callFunction(
      'follow-channel',
      { organizationId, channel: 'arrakis_esport' },
      admin.token,
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: 'twitch_unavailable',
      message: 'La clé Twitch n’est pas installée sur le serveur.',
    });
    expect(await followed()).toEqual([]);
  });

  it('laissent l’admin changer l’ordre des chaînes, puis en retirer une', async () => {
    await sql`
      insert into followed_channels (organization_id, login, position)
      values (${organizationId}, 'un', 1), (${organizationId}, 'deux', 2)`;

    const reordered = await callFunction(
      'reorder-followed-channels',
      { organizationId, before: ['un', 'deux'], after: ['deux', 'un'] },
      admin.token,
    );
    expect(reordered.status).toBe(200);
    expect(await followed()).toEqual(['deux', 'un']);

    const removed = await callFunction(
      'unfollow-channel',
      { organizationId, login: 'deux' },
      admin.token,
    );
    expect(removed.status).toBe(200);
    expect(await followed()).toEqual(['un']);
  });
});
