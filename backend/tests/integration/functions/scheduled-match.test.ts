import { V1_RATING_RULES } from '#domain/index.ts';
import { LOCAL_DATABASE_URL } from '#infrastructure/local.ts';
import { FIXTURE_ROWS, LEAGUE_ID } from '#support/application/fixture.ts';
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

/** Les Edge Functions des matchs à venir, sur l'API locale (`pnpm db:start`). */
const SLUG = 'essai-fonction-a-venir';
const USERS_DOMAIN = 'fonction-a-venir.essai.local';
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

const createTeam = async (tag: string): Promise<string> => {
  const response = await callFunction(
    'create-team',
    { organizationId, tag, name: `Équipe ${tag}`, divisions: ['div1'] },
    admin.token,
  );
  return ((await response.json()) as { teamId: string }).teamId;
};

describe('les fonctions des matchs à venir', () => {
  it('refusent un visiteur sans connexion', async () => {
    const response = await callFunction('delete-scheduled-match', {
      organizationId,
      editionId: LEAGUE_ID,
      version: 1,
      scheduledMatchId: LEAGUE_ID,
    });

    expect(response.status).toBe(401);
  });

  it('laissent l’admin en saisir un, le corriger, le trancher, puis le supprimer', async () => {
    const teamIds = [await createTeam('NOX'), await createTeam('ION')];
    const target = { organizationId, editionId: LEAGUE_ID };
    const entry = { matchday: 3, teamIds, date: '2026-12-18', time: '21:00' };

    const malformed = await callFunction(
      'schedule-match',
      { ...target, version: 1, ...entry, time: '21h' },
      admin.token,
    );
    expect(malformed.status).toBe(400);

    const scheduled = await callFunction(
      'schedule-match',
      { ...target, version: 1, ...entry },
      admin.token,
    );
    expect(scheduled.status).toBe(200);
    const { scheduledMatchId } = (await scheduled.json()) as { scheduledMatchId: string };

    const corrected = await callFunction(
      'correct-scheduled-match',
      { ...target, version: 2, scheduledMatchId, ...entry, matchday: 4 },
      admin.token,
    );
    expect(corrected.status).toBe(200);
    const [stored] = await sql<{ matchday: number; starts_at: Date }[]>`
      select matchday, starts_at from scheduled_matches where id = ${scheduledMatchId}`;
    expect(stored).toEqual({ matchday: 4, starts_at: new Date('2026-12-18T20:00:00.000Z') });

    const ruled = await callFunction(
      'rule-scheduled-match',
      { ...target, version: 3, scheduledMatchId, ruling: { kind: 'forfeit', teamId: teamIds[1] } },
      admin.token,
    );
    expect(ruled.status).toBe(200);
    expect(
      await sql`select cancelled, forfeit_team_id from scheduled_matches where id = ${scheduledMatchId}`,
    ).toEqual([{ cancelled: false, forfeit_team_id: teamIds[1] }]);

    const deleted = await callFunction(
      'delete-scheduled-match',
      { ...target, version: 4, scheduledMatchId },
      admin.token,
    );
    expect(deleted.status).toBe(200);
    expect(await sql`select 1 from scheduled_matches where id = ${scheduledMatchId}`).toHaveLength(
      0,
    );
  });
});
