import { V1_RATING_RULES } from '#domain/index.ts';
import { LOCAL_DATABASE_URL } from '#infrastructure/local.ts';
import { FIXTURE_ROWS, LEAGUE_ID, MATCH_ID } from '#support/application/fixture.ts';
import { matchEntry } from '#support/application/match-entry.ts';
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

/** Les Edge Functions `correct-match`, `correct-series`, `change-event-mvp` et `delete-match`, sur l'API locale (`pnpm db:start`). */
const SLUG = 'essai-fonction-correction';
const USERS_DOMAIN = 'fonction-correction.essai.local';
const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });

async function reset(): Promise<void> {
  await removeOrganization(sql, SLUG);
  await removeUsers(sql, USERS_DOMAIN);
}

let organizationId: string;
let admin: SignedUp;
let ids: string[];

beforeAll(async () => {
  await reset();
  organizationId = await createOrganization(sql, SLUG, V1_RATING_RULES, FIXTURE_ROWS);
  admin = await signUpAs(`admin@${USERS_DOMAIN}`);
  await sql`
    insert into organization_members (organization_id, user_id, role)
    values (${organizationId}, ${admin.id}, 'admin')`;
  const rows = await sql<{ id: string }[]>`
    insert into players ${sql(
      Array.from({ length: 10 }, (_, i) => ({
        organization_id: organizationId,
        nickname: `Joueur ${String(i + 1)}`,
      })),
    )}
    returning id`;
  ids = rows.map((r) => r.id);
});

afterAll(async () => {
  await reset();
  await sql.end();
});

const target = (version: number) => ({
  organizationId,
  editionId: LEAGUE_ID,
  version,
  matchId: MATCH_ID,
});

describe('les fonctions qui corrigent les résultats d’une édition', () => {
  it('refusent un visiteur sans connexion', async () => {
    const correction = { ...target(1), ...matchEntry(ids), isFinal: false };

    expect((await callFunction('correct-match', correction)).status).toBe(401);
    expect((await callFunction('delete-match', target(1))).status).toBe(401);
    const mvp = { organizationId, editionId: LEAGUE_ID, version: 1, eventMvpPlayerId: null };
    expect((await callFunction('change-event-mvp', mvp)).status).toBe(401);
    const series = { organizationId, editionId: LEAGUE_ID, version: 1, seriesId: MATCH_ID };
    const details = { round: null, matchday: 4 };
    expect((await callFunction('correct-series', { ...series, ...details })).status).toBe(401);
  });

  it('laissent l’admin corriger un match publié, changer sa série et le MVP, puis le supprimer', async () => {
    const corrected = await callFunction(
      'correct-match',
      { ...target(1), ...matchEntry(ids), isFinal: false },
      admin.token,
    );
    expect(corrected.status).toBe(200);
    const [match] = await sql<{ draft: boolean; winner_team: string }[]>`
      select draft, winner_team from matches where id = ${MATCH_ID}`;
    expect(match).toEqual({ draft: false, winner_team: 'Ionia' });

    const mvp = {
      organizationId,
      editionId: LEAGUE_ID,
      version: 2,
      eventMvpPlayerId: ids[7],
    };
    expect((await callFunction('change-event-mvp', mvp, admin.token)).status).toBe(200);
    const [edition] = await sql<{ event_mvp_player_id: string }[]>`
      select event_mvp_player_id from editions where id = ${LEAGUE_ID}`;
    expect(edition?.event_mvp_player_id).toBe(ids[7]);

    const joined = {
      ...target(3),
      ...matchEntry(ids),
      isFinal: false,
      series: { kind: 'new', round: null, matchday: 4 },
    };
    expect((await callFunction('correct-match', joined, admin.token)).status).toBe(200);
    const [series] = await sql<{ id: string }[]>`
      select series_id as id from matches where id = ${MATCH_ID}`;
    const correction = {
      organizationId,
      editionId: LEAGUE_ID,
      version: 4,
      seriesId: series?.id,
      round: null,
      matchday: 5,
      bestOf: 5,
    };
    expect((await callFunction('correct-series', correction, admin.token)).status).toBe(200);
    const [inBo5] = await sql`
      select matchday, best_of from series where id = ${series?.id ?? null}`;
    expect(inBo5).toEqual({ matchday: 5, best_of: 5 });

    expect((await callFunction('delete-match', target(5), admin.token)).status).toBe(200);
    expect(await sql`select 1 from matches where id = ${MATCH_ID}`).toHaveLength(0);
  });
});
