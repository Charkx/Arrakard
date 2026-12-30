import { V1_RATING_RULES } from '#domain/index.ts';
import { LOCAL_DATABASE_URL } from '#infrastructure/local.ts';
import { FIXTURE_ROWS, ZEPHYR_ID } from '#support/application/fixture.ts';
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
import { anImage } from '#support/images.ts';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** Les Edge Functions des équipes, sur l'API locale (`pnpm db:start`). */
const SLUG = 'essai-fonction-equipes';
const USERS_DOMAIN = 'fonction-equipes.essai.local';
const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });

async function reset(): Promise<void> {
  await removeOrganization(sql, SLUG);
  await removeUsers(sql, USERS_DOMAIN);
}

let organizationId: string;
let admin: SignedUp;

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

describe('les fonctions des équipes', () => {
  it('refusent un visiteur sans connexion', async () => {
    const response = await callFunction('create-team', {
      organizationId,
      tag: 'ARK',
      name: 'Arrakis',
      divisions: [],
    });

    expect(response.status).toBe(401);
  });

  it('refusent un tag mal formé', async () => {
    const response = await callFunction(
      'create-team',
      { organizationId, tag: 'A', name: 'Arrakis', divisions: [] },
      admin.token,
    );

    expect(response.status).toBe(400);
  });

  it('laissent l’admin créer une équipe, y transférer un joueur, la colorer, puis l’archiver', async () => {
    const created = await callFunction(
      'create-team',
      { organizationId, tag: 'ark', name: 'Arrakis', divisions: ['div1'] },
      admin.token,
    );
    expect(created.status).toBe(200);
    const { teamId } = (await created.json()) as { teamId: string };

    const transferred = await callFunction(
      'transfer-player',
      { organizationId, playerId: ZEPHYR_ID, to: { teamId, status: 'starter' } },
      admin.token,
    );
    expect(transferred.status).toBe(200);

    const colored = await callFunction(
      'change-team-color',
      { organizationId, teamId, color: '#3FB8C9' },
      admin.token,
    );
    expect(colored.status).toBe(200);
    const unreadable = await callFunction(
      'change-team-color',
      { organizationId, teamId, color: '#000000' },
      admin.token,
    );
    expect(unreadable.status).toBe(409);

    const archived = await callFunction('archive-team', { organizationId, teamId }, admin.token);
    expect(archived.status).toBe(200);

    const again = await callFunction('archive-team', { organizationId, teamId }, admin.token);
    expect(again.status).toBe(409);

    const [team] = await sql<{ tag: string; color: string | null; archived: boolean }[]>`
      select tag, color, archived_at is not null as archived from teams where id = ${teamId}`;
    expect(team).toEqual({ tag: 'ARK', color: '#3fb8c9', archived: true });
    const stints = await sql<{ left_on: string | null }[]>`
      select left_on::text from team_memberships where player_id = ${ZEPHYR_ID}`;
    expect(stints).toHaveLength(1);
    expect(stints[0]?.left_on).not.toBeNull();
  });

  it('laissent l’admin changer les divisions d’une équipe, et la restaurer après l’avoir archivée', async () => {
    const created = await callFunction(
      'create-team',
      { organizationId, tag: 'VNT', name: 'Vent du Sud', divisions: ['div2'] },
      admin.token,
    );
    const { teamId } = (await created.json()) as { teamId: string };
    const changeDivisions = (divisions: readonly string[]) =>
      callFunction('change-team-divisions', { organizationId, teamId, divisions }, admin.token);
    const restore = () => callFunction('restore-team', { organizationId, teamId }, admin.token);

    expect((await changeDivisions(['div1'])).status).toBe(200);
    expect((await changeDivisions(['div3'])).status).toBe(400);
    expect((await restore()).status).toBe(409);
    await callFunction('archive-team', { organizationId, teamId }, admin.token);
    expect((await changeDivisions(['div2'])).status).toBe(409);
    expect((await restore()).status).toBe(200);

    const [team] = await sql<{ divisions: string[]; archived: boolean }[]>`
      select divisions, archived_at is not null as archived from teams where id = ${teamId}`;
    expect(team).toEqual({ divisions: ['div1'], archived: false });
  });

  describe('le logo d’une équipe', () => {
    let teamId: string;
    const send = (image: Uint8Array | null, token?: string) =>
      callFunction(
        'change-team-logo',
        { organizationId, teamId, image: image && Buffer.from(image).toString('base64') },
        token,
      );

    beforeAll(async () => {
      const created = await callFunction(
        'create-team',
        { organizationId, tag: 'LGO', name: 'Équipe au logo', divisions: [] },
        admin.token,
      );
      ({ teamId } = (await created.json()) as { teamId: string });
    });

    it('demande d’être connecté', async () => {
      expect((await send(null)).status).toBe(401);
    });

    it('est refusé d’après ses octets', async () => {
      const response = await send(new TextEncoder().encode('<svg/>'), admin.token);

      expect(response.status).toBe(409);
      expect(await response.text()).toContain('n’est pas une image PNG, JPEG ou WebP');
    });

    it('est refusé avec un message clair quand il est à peine trop lourd', async () => {
      const response = await send(anImage('png', 524_289), admin.token);

      expect(response.status).toBe(409);
      expect(await response.text()).toContain('trop lourd');
    });

    it('n’est pas écrit si le stockage ne répond pas', async () => {
      // Le service de stockage ne tourne pas dans la base locale.
      expect((await send(anImage('png'), admin.token)).status).toBe(500);

      const [team] = await sql`select logo_file from teams where id = ${teamId}`;
      expect(team).toEqual({ logo_file: null });
    }, 15_000);

    it('se retire', async () => {
      expect((await send(null, admin.token)).status).toBe(200);
    });
  });

  it('laissent l’admin renommer une équipe, sauf avec le tag d’une autre', async () => {
    const create = async (tag: string, name: string) => {
      const response = await callFunction(
        'create-team',
        { organizationId, tag, name, divisions: [] },
        admin.token,
      );
      return ((await response.json()) as { teamId: string }).teamId;
    };
    const teamId = await create('NOX', 'Noxus');
    await create('ION', 'Ionia');
    const rename = (request: object) =>
      callFunction('rename-team', { organizationId, teamId, ...request }, admin.token);

    expect((await rename({ tag: 'nov', name: 'Nova' })).status).toBe(200);
    expect((await rename({})).status).toBe(400);
    const taken = await rename({ tag: 'ION', name: 'Nova' });
    expect(taken.status).toBe(409);
    expect(await taken.text()).toContain('« ION » est déjà le tag de l’équipe ION · Ionia.');

    const [team] = await sql<{ tag: string; name: string; former_tags: string[] }[]>`
      select tag, name, former_tags from teams where id = ${teamId}`;
    expect(team).toEqual({ tag: 'NOV', name: 'Nova', former_tags: ['NOX'] });
  });
});
