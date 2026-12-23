import {
  closeEdition,
  correctMatch,
  executeCommand,
  publishEdition,
  recomputeProjections,
  type Command,
} from '#application/index.ts';
import { matchEntry } from '#support/application/match-entry.ts';
import { postgresRecomputePorts } from '#infrastructure/ports.ts';
import { describeCloseEditionContract } from '#support/application/close-edition-contract.ts';
import { LEAGUE_ID, MATCH_ID, ZEPHYR_ID } from '#support/application/fixture.ts';
import { describePublishEditionContract } from '#support/application/publish-edition-contract.ts';
import { describePublishAndAnnounceContract } from '#support/application/publish-and-announce-contract.ts';
import { describePreviewPublicationContract } from '#support/application/preview-publication-contract.ts';
import { describeSeasonContract } from '#support/application/season-contract.ts';
import { describeTeamContract } from '#support/application/team-contract.ts';
import { describePlayerContract } from '#support/application/player-contract.ts';
import { describeEditionContract } from '#support/application/edition-contract.ts';
import { describeRecordMatchContract } from '#support/application/record-match-contract.ts';
import { describeCorrectMatchContract } from '#support/application/correct-match-contract.ts';
import { describeDeleteMatchContract } from '#support/application/delete-match-contract.ts';
import { describeImportEditionContract } from '#support/application/import-edition-contract.ts';
import { describeImportDecisionsContract } from '#support/application/import-decisions-contract.ts';
import {
  postgresCommandHarness,
  resetPostgresHarness,
} from '#support/infrastructure/postgres-harness.ts';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import { LOCAL_DATABASE_URL } from '#infrastructure/local.ts';

/**
 * Les commandes contre la base locale (`pnpm db:start`) : la même suite qu'en
 * mémoire, puis ce que seule une vraie base montre, le verrou (ADR 0009).
 */
const NAMES = {
  slug: 'essai-commandes',
  otherSlug: 'essai-commandes-autre',
  usersDomain: 'commandes.essai.local',
};
const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });
const harness = postgresCommandHarness(sql, NAMES);
const { services, seed } = harness;

afterAll(async () => {
  await resetPostgresHarness(sql, NAMES);
  await sql.end();
});

describeCloseEditionContract('Postgres', () => harness);
describePublishEditionContract('Postgres', () => harness);
describePublishAndAnnounceContract('Postgres', () => harness);
describePreviewPublicationContract('Postgres', () => harness);
describeSeasonContract('Postgres', () => harness);
describeTeamContract('Postgres', () => harness);
describePlayerContract('Postgres', () => harness);
describeEditionContract('Postgres', () => harness);
describeRecordMatchContract('Postgres', () => harness);
describeCorrectMatchContract('Postgres', () => harness);
describeDeleteMatchContract('Postgres', () => harness);
describeImportEditionContract('Postgres', () => harness);
describeImportDecisionsContract('Postgres', () => harness);

describe('deux commandes en même temps (ADR 0009)', () => {
  it('la seconde attend la première, lit la nouvelle version, et répond par un conflit', async () => {
    const { organizationId, adminId } = await seed();
    const actor = { userId: adminId, organizationId };
    const input = { editionId: LEAGUE_ID, version: 1 };

    const results = await Promise.allSettled([
      executeCommand(services, actor, closeEdition, input),
      executeCommand(services, actor, closeEdition, input),
    ]);

    expect(results.map((r) => r.status).toSorted()).toEqual(['fulfilled', 'rejected']);
    expect(results.find((r) => r.status === 'rejected')?.reason).toMatchObject({
      reason: 'stale_version',
    });
    const [log] = await sql<{ count: number }[]>`
      select count(*)::int as count from command_log where organization_id = ${organizationId}`;
    expect(log?.count).toBe(1);
  });
});

describe('une erreur après l’écriture', () => {
  it('annule tout ce que la commande a écrit : ni clôture, ni journal', async () => {
    const { organizationId, adminId } = await seed();
    const closeThenFail: Command<{ editionId: string; version: number }, never> = {
      name: 'closeThenFail',
      async run(repositories, context, input) {
        await closeEdition.run(repositories, context, input);
        throw new Error('panne après l’écriture');
      },
    };

    await expect(
      executeCommand(services, { userId: adminId, organizationId }, closeThenFail, {
        editionId: LEAGUE_ID,
        version: 1,
      }),
    ).rejects.toThrow('panne');

    const [edition] = await sql<{ version: number; closed_at: Date | null }[]>`
      select version, closed_at from editions where id = ${LEAGUE_ID}`;
    expect(edition).toEqual({ version: 1, closed_at: null });
    const [log] = await sql<{ count: number }[]>`
      select count(*)::int as count from command_log where organization_id = ${organizationId}`;
    expect(log?.count).toBe(0);
  });
});

describe('les notes et les brouillons (ADR 0012)', () => {
  /** Les matchs de Zéphyr que compte sa note de saison. */
  async function zephyrGames(organizationId: string): Promise<number | undefined> {
    const [rating] = await sql<{ games: number }[]>`
      select games from player_season_ratings
      where organization_id = ${organizationId} and player_id = ${ZEPHYR_ID}`;
    return rating?.games;
  }

  it('un brouillon ne compte dans aucune note ; publié, il compte', async () => {
    const { organizationId, adminId } = await seed();
    await harness.addDraftMatch(organizationId, LEAGUE_ID);

    await recomputeProjections(postgresRecomputePorts(sql), organizationId);
    expect(await zephyrGames(organizationId)).toBe(1);

    await executeCommand(services, { userId: adminId, organizationId }, publishEdition, {
      editionId: LEAGUE_ID,
      version: 1,
    });
    expect(await zephyrGames(organizationId)).toBe(2);
  });
});

describe('le MVP d’un match de la v1 et sa correction (ADR 0049)', () => {
  it.each([
    ['le garde s’il joue encore le match', true],
    ['le perd s’il n’y joue plus', false],
  ])('%s', async (_case, stillPlays) => {
    const { organizationId, adminId } = await seed();
    const ids = await harness.addPlayers(organizationId, 10);
    await sql`update matches set mvp_player_id = ${ZEPHYR_ID} where id = ${MATCH_ID}`;

    await executeCommand(services, { userId: adminId, organizationId }, correctMatch, {
      editionId: LEAGUE_ID,
      version: 1,
      matchId: MATCH_ID,
      ...matchEntry(stillPlays ? [ZEPHYR_ID, ...ids] : ids),
    });

    const [match] = await sql<{ mvp_player_id: string | null }[]>`
      select mvp_player_id from matches where id = ${MATCH_ID}`;
    expect(match?.mvp_player_id).toBe(stillPlays ? ZEPHYR_ID : null);
  });
});
