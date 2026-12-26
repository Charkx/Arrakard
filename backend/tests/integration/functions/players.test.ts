import { V1_RATING_RULES } from '#domain/index.ts';
import { LOCAL_DATABASE_URL } from '#infrastructure/local.ts';
import { BRISE_ID, FIXTURE_ROWS, ZEPHYR_ID } from '#support/application/fixture.ts';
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

/** Les Edge Functions des profils, sur l'API locale (`pnpm db:start`). */
const SLUG = 'essai-fonction-profils';
const USERS_DOMAIN = 'fonction-profils.essai.local';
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

describe('les fonctions des profils', () => {
  it('refusent un visiteur sans connexion', async () => {
    const response = await callFunction('merge-players', {
      organizationId,
      absorbedId: BRISE_ID,
      keptId: ZEPHYR_ID,
    });

    expect(response.status).toBe(401);
  });

  it('refusent un identifiant Discord mal formé', async () => {
    const response = await callFunction(
      'link-discord-account',
      { organizationId, playerId: BRISE_ID, discordUserId: 'brise#0001' },
      admin.token,
    );

    expect(response.status).toBe(400);
  });

  it('laissent l’admin lier la carte du double, puis le fusionner : compte et personnalisation suivent', async () => {
    await sql`
      insert into card_customizations (organization_id, player_id, title)
      values (${organizationId}, ${BRISE_ID}, 'Le Vent')`;
    const linked = await callFunction(
      'link-discord-account',
      { organizationId, playerId: BRISE_ID, discordUserId: '123456789012345678' },
      admin.token,
    );
    expect(linked.status).toBe(200);

    const merged = await callFunction(
      'merge-players',
      { organizationId, absorbedId: BRISE_ID, keptId: ZEPHYR_ID },
      admin.token,
    );
    expect(merged.status).toBe(200);

    const again = await callFunction(
      'merge-players',
      { organizationId, absorbedId: BRISE_ID, keptId: ZEPHYR_ID },
      admin.token,
    );
    expect(again.status).toBe(404);
    const players = await sql<
      { id: string; merged_into: string | null; discord_user_id: string | null }[]
    >`
      select id, merged_into, discord_user_id from players
      where organization_id = ${organizationId} and id in (${BRISE_ID}, ${ZEPHYR_ID}) order by nickname`;
    const customizations = await sql<{ player_id: string; title: string }[]>`
      select player_id, title from card_customizations where organization_id = ${organizationId}`;
    expect(customizations).toEqual([{ player_id: ZEPHYR_ID, title: 'Le Vent' }]);
    expect(players).toEqual([
      { id: BRISE_ID, merged_into: ZEPHYR_ID, discord_user_id: null },
      { id: ZEPHYR_ID, merged_into: null, discord_user_id: '123456789012345678' },
    ]);
  });

  const rename = (playerId: string, nickname: string) =>
    callFunction(
      'rename-player',
      { organizationId, playerId, nickname, homonymAccepted: false },
      admin.token,
    );

  it('refusent un renommage en disant pourquoi', async () => {
    // Le test d'avant a fusionné Brise dans Zéphyr.
    expect((await rename(BRISE_ID, 'Mistral')).status).toBe(404);
    const empty = await rename(ZEPHYR_ID, ' ');
    expect(empty.status).toBe(409);
    expect(await empty.json()).toEqual({
      error: 'conflict',
      message: 'Le pseudo est vide ou illisible.',
    });
    const homonym = await rename(ZEPHYR_ID, 'sirocco');
    expect(homonym.status).toBe(409);
    expect(await homonym.json()).toMatchObject({ error: 'homonym' });
  });

  it('laissent l’admin renommer un joueur, et son nouveau pseudo s’affiche partout', async () => {
    expect((await rename(ZEPHYR_ID, 'Mistral')).status).toBe(200);

    const [card] = await sql<{ nickname: string; aliases: string[] }[]>`
      select nickname, aliases from gallery_view
      where organization_id = ${organizationId} and player_id = ${ZEPHYR_ID}`;
    expect(card).toEqual({ nickname: 'Mistral', aliases: ['brise', 'zephyr'] });
    // Aucune table ni vue ne garde une copie de l'ancien pseudo, sauf le journal.
    const relations = await sql<{ name: string }[]>`
      select table_name as name from information_schema.columns
      where table_schema = 'public' and column_name = 'organization_id'
        and table_name <> 'command_log'`;
    expect(relations.map((r) => r.name)).toContain('editions_view');
    for (const { name } of relations) {
      const rows = await sql`select * from ${sql(name)} where organization_id = ${organizationId}`;
      expect(JSON.stringify(rows), name).not.toContain('Zéphyr');
    }
  });
});
