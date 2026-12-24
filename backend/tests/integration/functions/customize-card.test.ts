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

/** L'Edge Function `customize-card`, sur l'API locale (`pnpm db:start`). */
const SLUG = 'essai-fonction-carte';
const USERS_DOMAIN = 'fonction-carte.essai.local';
const DISCORD_ID = '900000000000000061';
const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });

async function reset(): Promise<void> {
  await removeOrganization(sql, SLUG);
  await removeUsers(sql, USERS_DOMAIN);
}

let organizationId: string;
let member: SignedUp;

const accounts = async () => {
  const [row] = await sql<{ riot_accounts: unknown }[]>`
    select riot_accounts from card_customizations where player_id = ${ZEPHYR_ID}`;
  return row?.riot_accounts;
};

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
});

afterAll(async () => {
  await reset();
  await sql.end();
});

describe('la fonction qui personnalise une carte', () => {
  it('refuse un visiteur sans connexion', async () => {
    const response = await callFunction('customize-card', { organizationId, title: null });

    expect(response.status).toBe(401);
  });

  it('enregistre les choix du joueur sur sa carte', async () => {
    const riotAccounts = [{ riotId: 'Zéphyr#EUW', main: true }];

    const response = await callFunction(
      'customize-card',
      { organizationId, riotAccounts },
      member.token,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ playerId: ZEPHYR_ID });
    expect(await accounts()).toEqual(riotAccounts);
  });

  it('refuse par 409 une option que la carte n’ouvre pas, même envoyée sans le site', async () => {
    // Zéphyr n'a pas de note de saison ici : ni titre, ni fond.
    for (const option of [{ title: 'rookie' }, { background: 'void' }]) {
      const response = await callFunction(
        'customize-card',
        { organizationId, ...option },
        member.token,
      );
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({ error: 'option_locked' });
    }
  });
});
