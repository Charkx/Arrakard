import { V1_RATING_RULES } from '#domain/index.ts';
import { LOCAL_DATABASE_URL } from '#infrastructure/local.ts';
import { FIXTURE_ROWS, SEASON_ID, SIROCCO_ID, ZEPHYR_ID } from '#support/application/fixture.ts';
import { callFunction, signUp, type SignedUp } from '#support/infrastructure/functions.ts';
import {
  createOrganization,
  removeOrganization,
  removeUsers,
} from '#support/infrastructure/organizations.ts';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** L'Edge Function `simulate-rules`, sur l'API locale (`pnpm db:start`). */
const SLUG = 'essai-simulation';
const USERS_DOMAIN = 'simulation.essai.local';
const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });
const simulate = (body: unknown, token?: string) => callFunction('simulate-rules', body, token);

async function reset(): Promise<void> {
  await removeOrganization(sql, SLUG);
  await removeUsers(sql, USERS_DOMAIN);
}

let organizationId: string;
let admin: SignedUp;
let member: SignedUp;

beforeAll(async () => {
  await reset();
  organizationId = await createOrganization(sql, SLUG, V1_RATING_RULES, FIXTURE_ROWS);
  admin = await signUp(`admin@${USERS_DOMAIN}`);
  member = await signUp(`membre@${USERS_DOMAIN}`);
  await sql`
    insert into organization_members (organization_id, user_id, role)
    values (${organizationId}, ${admin.id}, 'admin'), (${organizationId}, ${member.id}, 'member')`;
});

afterAll(async () => {
  await reset();
  await sql.end();
});

describe('la fonction simulate-rules', () => {
  const input = () => ({ organizationId, rules: 'e1_e2' });

  it('refuse un visiteur sans connexion', async () => {
    expect((await simulate(input())).status).toBe(401);
  });

  it('refuse un membre qui n’est pas admin', async () => {
    expect((await simulate(input(), member.token)).status).toBe(403);
  });

  it('refuse une formule inconnue', async () => {
    expect((await simulate({ organizationId, rules: 'e3' }, admin.token)).status).toBe(400);
  });

  it('rend à l’admin l’avant/après de la saison, sans rien publier', async () => {
    const response = await simulate(input(), admin.token);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      rules: 'e1_e2',
      previousRules: 'v1',
      seasonId: SEASON_ID,
      players: [
        { playerId: ZEPHYR_ID, ratingBefore: 66, ratingAfter: 66 },
        { playerId: SIROCCO_ID, ratingBefore: 60, ratingAfter: 60 },
      ],
    });
    const [written] = await sql<{ notes: number; logged: number }[]>`
      select (select count(*)::int from patch_notes where organization_id = ${organizationId}) as notes,
             (select count(*)::int from command_log where organization_id = ${organizationId}) as logged`;
    expect(written).toEqual({ notes: 0, logged: 0 });
  });
});
