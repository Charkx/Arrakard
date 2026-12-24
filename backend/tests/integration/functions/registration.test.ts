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
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

/** Les Edge Functions `register`, `unregister` et `remove-registration`, sur l'API locale (`pnpm db:start`). */
const SLUG = 'essai-fonction-inscription';
const USERS_DOMAIN = 'fonction-inscription.essai.local';
const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });

async function reset(): Promise<void> {
  await removeOrganization(sql, SLUG);
  await removeUsers(sql, USERS_DOMAIN);
}

let organizationId: string;
let editionId: string;
let member: SignedUp;
let outsider: SignedUp;
let admin: SignedUp;

/** Lie un compte Discord d'essai à cet utilisateur, comme une connexion par Discord. */
async function connectDiscord(userId: string, id: string, name: string): Promise<void> {
  const data = sql.json({ sub: id, provider_id: id, full_name: name });
  // Sans ses dates, Supabase Auth ne sait pas relire l'identité, et refuse le jeton.
  await sql`
    insert into auth.identities
      (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (${id}, ${userId}, ${data}, 'discord', now(), now(), now())`;
}

const registered = () =>
  sql<{ pseudo: string; role: string }[]>`
    select pseudo, role from registrations where edition_id = ${editionId} order by pseudo`;

beforeAll(async () => {
  await reset();
  organizationId = await createOrganization(sql, SLUG, V1_RATING_RULES, FIXTURE_ROWS);
  member = await signUp(`membre@${USERS_DOMAIN}`);
  outsider = await signUp(`ailleurs@${USERS_DOMAIN}`);
  admin = await signUp(`admin@${USERS_DOMAIN}`);
  await sql`
    insert into organization_members (organization_id, user_id, role)
    values (${organizationId}, ${member.id}, 'member'), (${organizationId}, ${admin.id}, 'admin')`;
  await connectDiscord(member.id, '900000000000000031', 'membre.essai');
  await connectDiscord(outsider.id, '900000000000000032', 'ailleurs.essai');
  // L'horloge des fonctions est la vraie : une date lointaine reste à venir.
  const [edition] = await sql<{ id: string }[]>`
    insert into editions (organization_id, name, type, date, capacity)
    values (${organizationId}, 'IH à venir', 'inhouse', '2099-01-01', 1) returning id`;
  editionId = edition?.id ?? '';
});

beforeEach(async () => {
  await sql`delete from registrations where edition_id = ${editionId}`;
});

afterAll(async () => {
  await reset();
  await sql.end();
});

describe('les fonctions qui inscrivent à une édition', () => {
  it('refusent un visiteur sans connexion', async () => {
    const input = { organizationId, editionId };

    expect((await callFunction('register', { ...input, role: 'TOP' })).status).toBe(401);
    expect((await callFunction('unregister', input)).status).toBe(401);
  });

  it('refusent un compte qui n’est pas membre du Discord', async () => {
    const response = await callFunction(
      'register',
      { organizationId, editionId, role: 'TOP' },
      outsider.token,
    );

    expect(response.status).toBe(403);
    expect(await registered()).toHaveLength(0);
  });

  it('laissent un simple membre s’inscrire, puis se désinscrire', async () => {
    const input = { organizationId, editionId };

    const response = await callFunction('register', { ...input, role: 'JGL' }, member.token);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ editionId, role: 'JGL' });
    expect([...(await registered())]).toEqual([{ pseudo: 'membre.essai', role: 'JGL' }]);

    expect((await callFunction('unregister', input, member.token)).status).toBe(200);
    expect(await registered()).toHaveLength(0);
  });

  it('répondent 409 et sa raison quand l’édition est pleine', async () => {
    await sql`
      insert into registrations (organization_id, edition_id, discord_user_id, pseudo, role)
      values (${organizationId}, ${editionId}, '900000000000000033', 'Déjà là', 'MID')`;

    const response = await callFunction(
      'register',
      { organizationId, editionId, role: 'TOP' },
      member.token,
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: 'edition_full' });
  });
});

describe('la fonction qui retire un inscrit', () => {
  /** Inscrit un joueur sorti du Discord, et rend ce que la commande attend. */
  async function registeredPlayer() {
    const [row] = await sql<{ id: string }[]>`
      insert into registrations (organization_id, edition_id, discord_user_id, pseudo, role)
      values (${organizationId}, ${editionId}, '900000000000000034', 'Parti', 'MID') returning id`;
    return { organizationId, editionId, registrationId: row?.id ?? '' };
  }

  it('refuse un visiteur et un simple membre', async () => {
    const input = await registeredPlayer();

    expect((await callFunction('remove-registration', input)).status).toBe(401);
    expect((await callFunction('remove-registration', input, member.token)).status).toBe(403);
    expect(await registered()).toHaveLength(1);
  });

  it('laisse un admin le retirer, puis répond que c’est déjà fait', async () => {
    const input = await registeredPlayer();

    const response = await callFunction('remove-registration', input, admin.token);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ editionId });
    expect(await registered()).toHaveLength(0);

    const again = await callFunction('remove-registration', input, admin.token);
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ error: 'already_done' });
  });
});
