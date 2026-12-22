import { V1_RATING_RULES } from '#domain/index.ts';
import { DRAFT_MATCH_NUMBER } from '#support/application/command-harness.ts';
import { FIXTURE_ROWS, LEAGUE_ID, ZEPHYR_ID } from '#support/application/fixture.ts';
import { callFunction, signUp, type SignedUp } from '#support/infrastructure/functions.ts';
import {
  createOrganization,
  removeOrganization,
  removeUsers,
} from '#support/infrastructure/organizations.ts';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LOCAL_DATABASE_URL } from '#infrastructure/local.ts';

/**
 * L'Edge Function `preview-publication`, de bout en bout sur l'API locale :
 * l'admin lit ce que la publication changera, un visiteur ni un membre ne le
 * lisent (ADR 0012, ADR 0042).
 */
const SLUG = 'essai-apercu';
const USERS_DOMAIN = 'apercu.essai.local';
const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });
const preview = (body: unknown, token?: string) => callFunction('preview-publication', body, token);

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
  const [draft] = await sql<{ id: string }[]>`
    insert into matches (organization_id, edition_id, match_number, winner_team, duration_seconds, draft)
    values (${organizationId}, ${LEAGUE_ID}, ${DRAFT_MATCH_NUMBER}, 'ARK', 1500, true)
    returning id`;
  await sql`
    insert into performances (organization_id, match_id, line, side, player_id, team, role,
                              champion, result, kills, deaths, assists, gold)
    values (${organizationId}, ${draft?.id ?? ''}, 2, 'A', ${ZEPHYR_ID}, 'ARK', 'MID',
            'Ahri', 'loss', 0, 9, 1, 8000)`;
});

afterAll(async () => {
  await reset();
  await sql.end();
});

describe('la fonction preview-publication', () => {
  const input = () => ({ organizationId, editionId: LEAGUE_ID });

  it('refuse un visiteur sans connexion', async () => {
    expect((await preview(input())).status).toBe(401);
  });

  it('refuse un membre qui n’est pas admin', async () => {
    const response = await preview(input(), member.token);

    expect(response.status).toBe(403);
  });

  it('rend à l’admin la note avant et après des joueurs du brouillon, sans rien publier', async () => {
    const response = await preview(input(), admin.token);

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      players: { ratingBefore: number; ratingAfter: number }[];
    };
    expect(body).toMatchObject({
      editionId: LEAGUE_ID,
      version: 1,
      players: [{ playerId: ZEPHYR_ID }],
    });
    expect(body.players[0]?.ratingAfter).toBeLessThan(body.players[0]?.ratingBefore ?? 0);
    const [row] = await sql<{ count: number }[]>`
      select count(*)::int as count from matches where edition_id = ${LEAGUE_ID} and draft`;
    expect(row?.count).toBe(1);
  });

  it('refuse une entrée qui ne suit pas le contrat', async () => {
    const response = await preview({ organizationId }, admin.token);

    expect(response.status).toBe(400);
  });
});
