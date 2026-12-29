import { V1_RATING_RULES } from '#domain/index.ts';
import { LOCAL_DATABASE_URL } from '#infrastructure/local.ts';
import { FIXTURE_ROWS, ZEPHYR_ID } from '#support/application/fixture.ts';
import { callFunction, signUp, type SignedUp } from '#support/infrastructure/functions.ts';
import {
  createOrganization,
  removeOrganization,
  removeUsers,
} from '#support/infrastructure/organizations.ts';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * L'Edge Function `change-photo`, sur l'API locale (`pnpm db:start`). Le service de stockage n'y
 * tourne pas : on vérifie ce qui est écrit en base, et qu'une panne du stockage ne bloque rien.
 */
const SLUG = 'essai-fonction-photo';
const USERS_DOMAIN = 'fonction-photo.essai.local';
const DISCORD_ID = '900000000000000081';
const FILE = '90000000-0000-4000-8000-000000000081.webp';
const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });

async function reset(): Promise<void> {
  await removeOrganization(sql, SLUG);
  await removeUsers(sql, USERS_DOMAIN);
}

let organizationId: string;
let member: SignedUp;

const shownPhotos = () => sql`select player_id, file from player_photos(${organizationId})`;

beforeAll(async () => {
  await reset();
  organizationId = await createOrganization(sql, SLUG, V1_RATING_RULES, FIXTURE_ROWS);
  member = await signUp(`membre@${USERS_DOMAIN}`);
  await sql`
    insert into organization_members (organization_id, user_id, role)
    values (${organizationId}, ${member.id}, 'member')`;
  const data = sql.json({ sub: DISCORD_ID, provider_id: DISCORD_ID, full_name: 'membre.essai' });
  // Sans ses dates, Supabase Auth ne sait pas relire l'identité, et refuse le jeton.
  await sql`
    insert into auth.identities
      (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (${DISCORD_ID}, ${member.id}, ${data}, 'discord', now(), now(), now())`;
  await sql`update players set discord_user_id = ${DISCORD_ID} where id = ${ZEPHYR_ID}`;
  await sql`
    insert into discord_photos (organization_id, discord_user_id, file, avatar_hash)
    values (${organizationId}, ${DISCORD_ID}, ${FILE}, 'empreinte')`;
});

afterAll(async () => {
  await reset();
  await sql.end();
});

describe('la fonction qui retire ou remet une photo', () => {
  it('refuse un visiteur sans connexion', async () => {
    expect((await callFunction('change-photo', { organizationId, shown: false })).status).toBe(401);
  });

  it('refuse une adresse d’image envoyée par le navigateur', async () => {
    const body = { organizationId, shown: true, url: 'https://exemple.test/photo.png' };

    expect((await callFunction('change-photo', body, member.token)).status).toBe(400);
  });

  it('retire la photo du site, même si le stockage ne répond pas', async () => {
    expect(await shownPhotos()).toHaveLength(1);

    const response = await callFunction(
      'change-photo',
      { organizationId, shown: false },
      member.token,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ photo: 'removed' });
    expect(await shownPhotos()).toHaveLength(0);
  }, 15_000);

  it('dit qu’il n’y a pas de photo à remettre quand Discord n’en a pas donné', async () => {
    const response = await callFunction(
      'change-photo',
      { organizationId, shown: true },
      member.token,
    );

    expect(await response.json()).toEqual({ photo: 'none' });
  }, 15_000);
});
