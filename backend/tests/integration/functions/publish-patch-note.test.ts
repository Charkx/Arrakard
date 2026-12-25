import { V1_RATING_RULES } from '#domain/index.ts';
import { LOCAL_DATABASE_URL } from '#infrastructure/local.ts';
import { FIXTURE_ROWS } from '#support/application/fixture.ts';
import {
  callFunction,
  signUp as signUpAs,
  type SignedUp,
} from '#support/infrastructure/functions.ts';
import {
  createOrganization,
  removeOrganization,
  removeUsers,
} from '#support/infrastructure/organizations.ts';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** L'Edge Function `publish-patch-note`, sur l'API locale (`pnpm db:start`). */
const SLUG = 'essai-fonction-patch';
const USERS_DOMAIN = 'fonction-patch.essai.local';
const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });

async function reset(): Promise<void> {
  await removeOrganization(sql, SLUG);
  await removeUsers(sql, USERS_DOMAIN);
}

let organizationId: string;
let admin: SignedUp;

const body = () => ({
  organizationId,
  rules: 'e1_e2',
  title: 'Les In House sortent de la note',
  reason: 'Une soirée se joue pour le plaisir.',
  changeBefore: 'Les In House comptent',
  changeAfter: 'Les In House ne comptent plus',
});

beforeAll(async () => {
  await reset();
  organizationId = await createOrganization(sql, SLUG, V1_RATING_RULES, FIXTURE_ROWS);
  admin = await signUpAs(`admin@${USERS_DOMAIN}`);
  await sql`
    insert into organization_members (organization_id, user_id, role)
    values (${organizationId}, ${admin.id}, 'admin')`;
});

afterAll(async () => {
  await reset();
  await sql.end();
});

describe('la fonction publish-patch-note', () => {
  it('refuse un visiteur sans connexion', async () => {
    expect((await callFunction('publish-patch-note', body())).status).toBe(401);
  });

  it('refuse une formule inconnue', async () => {
    const response = await callFunction(
      'publish-patch-note',
      { ...body(), rules: 'e3' },
      admin.token,
    );

    expect(response.status).toBe(400);
  });

  it('laisse l’admin publier une note de patch, une seule fois', async () => {
    const published = await callFunction('publish-patch-note', body(), admin.token);
    const again = await callFunction('publish-patch-note', body(), admin.token);

    expect(published.status).toBe(200);
    expect(again.status).toBe(409);
    const notes = await sql<{ formula_number: number; rules: string }[]>`
      select formula_number, rules from patch_notes_view where organization_id = ${organizationId}`;
    expect([...notes]).toEqual([{ formula_number: 1, rules: 'e1_e2' }]);
    const [shifts] = await sql<{ count: number }[]>`
      select count(*)::int as count from patch_note_shifts where organization_id = ${organizationId}`;
    expect(shifts?.count).toBe(2);
  });
});
