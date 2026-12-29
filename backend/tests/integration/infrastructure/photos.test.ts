import { changeMyPhoto, syncDiscordRoleAndPhoto } from '#application/index.ts';
import { LOCAL_DATABASE_URL } from '#infrastructure/local.ts';
import { ZEPHYR_ID } from '#support/application/fixture.ts';
import {
  postgresCommandHarness,
  resetPostgresHarness,
} from '#support/infrastructure/postgres-harness.ts';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';

/** Ce que seule la vraie base montre des photos (ADR 0075) : un joueur archivé. */
const NAMES = {
  slug: 'essai-photos',
  otherSlug: 'essai-photos-autre',
  usersDomain: 'photos.essai.local',
};
const DISCORD_ID = '900000000000000091';
const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });
const harness = postgresCommandHarness(sql, NAMES);

afterAll(async () => {
  await resetPostgresHarness(sql, NAMES);
  await sql.end();
});

describe('la photo d’un joueur archivé, sur Postgres', () => {
  it('quitte le site aussitôt, puis le stockage à la connexion suivante', async () => {
    const { organizationId, memberId } = await harness.seed();
    await harness.setDiscordServer(organizationId, { guildId: '1', adminRoleId: '2' });
    await harness.connectDiscord(memberId, { id: DISCORD_ID, name: 'archivé.essai' });
    await harness.setDiscordAvatar(
      memberId,
      `https://cdn.discordapp.com/avatars/${DISCORD_ID}/0123456789abcdef0123456789abcdef.png`,
    );
    await sql`update players set discord_user_id = ${DISCORD_ID} where id = ${ZEPHYR_ID}`;
    await sql`
      insert into organization_members (organization_id, user_id, role)
      values (${organizationId}, ${memberId}, 'member') on conflict do nothing`;
    const stored = new Set<string>();
    const services = {
      ...harness.services,
      discord: { guildMember: () => Promise.resolve({ discordUserId: DISCORD_ID, roles: [] }) },
      source: { download: () => Promise.resolve(new Uint8Array([1])) },
      files: {
        newName: () => `${crypto.randomUUID()}.webp`,
        put: (file: string) => Promise.resolve(void stored.add(file)),
        remove: (files: readonly string[]) => {
          for (const file of files) stored.delete(file);
          return Promise.resolve();
        },
      },
      reportError: (_context: string, error: unknown) => {
        throw error;
      },
    };
    const actor = { userId: memberId, organizationId };
    expect(await changeMyPhoto(services, actor, { shown: true })).toEqual({ photo: 'shown' });
    expect((await harness.shownPhotos(organizationId)).has(ZEPHYR_ID)).toBe(true);

    await sql`update players set archived = true where id = ${ZEPHYR_ID}`;

    expect((await harness.shownPhotos(organizationId)).size).toBe(0);
    await syncDiscordRoleAndPhoto(services, memberId, { organizationId, providerToken: 'jeton' });
    expect(stored.size).toBe(0);
  });
});
