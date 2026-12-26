import { V1_RATING_RULES } from '#domain/index.ts';
import { LOCAL_DATABASE_URL } from '#infrastructure/local.ts';
import { FIXTURE_ROWS } from '#support/application/fixture.ts';
import { RENAMED_TEAMS, TEAM_TEXT_CASES } from '#support/domain/team-texts.ts';
import { createOrganization, removeOrganization } from '#support/infrastructure/organizations.ts';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** La règle d'une équipe renommée existe deux fois (ADR 0068) : la base suit les cas du domaine. */
const SLUG = 'essai-textes-equipes';
const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });
let organizationId: string;

beforeAll(async () => {
  await removeOrganization(sql, SLUG);
  organizationId = await createOrganization(sql, SLUG, V1_RATING_RULES, {
    ...FIXTURE_ROWS,
    teams: RENAMED_TEAMS.map(({ id, tag, name, formerTags, formerNames }) => ({
      id,
      tag,
      name,
      archived_at: null,
      former_tags: formerTags,
      former_names: formerNames,
    })),
  });
});

afterAll(async () => {
  await removeOrganization(sql, SLUG);
  await sql.end();
});

describe('current_team_text, en SQL', () => {
  it.each(TEAM_TEXT_CASES)('$why', async ({ type = 'league_div1', text, current }) => {
    const [row] = await sql<{ current: string }[]>`
      select current_team_text(${organizationId}, ${type}, ${text}) as current`;

    expect(row?.current).toBe(current);
  });
});
