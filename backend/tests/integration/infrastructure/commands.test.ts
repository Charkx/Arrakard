import {
  changeEventMvp,
  closeEdition,
  executeCommand,
  followChannel,
  publishEdition,
  recomputeProjections,
  reorderFollowedChannels,
  customizeCard,
  register,
  type Command,
} from '#application/index.ts';
import { postgresRecomputePorts } from '#infrastructure/ports.ts';
import { describeCloseEditionContract } from '#support/application/close-edition-contract.ts';
import { LEAGUE_ID, MATCH_ID, SIROCCO_ID, ZEPHYR_ID } from '#support/application/fixture.ts';
import { describePublishEditionContract } from '#support/application/publish-edition-contract.ts';
import { describePublishAndAnnounceContract } from '#support/application/publish-and-announce-contract.ts';
import { describePreviewPublicationContract } from '#support/application/preview-publication-contract.ts';
import { describeSeasonContract } from '#support/application/season-contract.ts';
import { describeFollowedChannelsContract } from '#support/application/followed-channels-contract.ts';
import { describePatchNoteContract } from '#support/application/patch-note-contract.ts';
import { describeSimulateRulesContract } from '#support/application/simulate-rules-contract.ts';
import { describeRenameTeamContract } from '#support/application/rename-team-contract.ts';
import { describeTeamContract } from '#support/application/team-contract.ts';
import { describeTeamLogoContract } from '#support/application/team-logo-contract.ts';
import { describePlayerContract } from '#support/application/player-contract.ts';
import { describeEditionContract } from '#support/application/edition-contract.ts';
import { describeRegistrationContract } from '#support/application/registration-contract.ts';
import { describeCustomizeCardContract } from '#support/application/customize-card-contract.ts';
import { describePhotoContract } from '#support/application/photo-contract.ts';
import { describeRecordMatchContract } from '#support/application/record-match-contract.ts';
import { describeCorrectMatchContract } from '#support/application/correct-match-contract.ts';
import { describeSeriesContract } from '#support/application/series-contract.ts';
import { describeDeleteMatchContract } from '#support/application/delete-match-contract.ts';
import { describeChangeEventMvpContract } from '#support/application/change-event-mvp-contract.ts';
import { describeScheduledMatchContract } from '#support/application/scheduled-match-contract.ts';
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
describePatchNoteContract('Postgres', () => harness);
describeFollowedChannelsContract('Postgres', () => harness);
describeSimulateRulesContract('Postgres', () => harness);
describeTeamContract('Postgres', () => harness);
describeRenameTeamContract('Postgres', () => harness);
describeTeamLogoContract('Postgres', () => harness);
describePlayerContract('Postgres', () => harness);
describeEditionContract('Postgres', () => harness);
describeRecordMatchContract('Postgres', () => harness);
describeRegistrationContract('Postgres', () => harness);
describeCustomizeCardContract('Postgres', () => harness);
describePhotoContract('Postgres', () => harness);
describeCorrectMatchContract('Postgres', () => harness);
describeDeleteMatchContract('Postgres', () => harness);
describeSeriesContract('Postgres', () => harness);
describeChangeEventMvpContract('Postgres', () => harness);
describeScheduledMatchContract('Postgres', () => harness);
describeImportEditionContract('Postgres', () => harness);
describeImportDecisionsContract('Postgres', () => harness);

describe('deux commandes en même temps (ADR 0009)', () => {
  it('deux membres ne prennent pas tous les deux la dernière place', async () => {
    const { organizationId, adminId, memberId } = await seed();
    await harness.connectDiscord(adminId, { id: '900000000000000041', name: 'Un' });
    await harness.connectDiscord(memberId, { id: '900000000000000042', name: 'Deux' });
    const [edition] = await sql<{ id: string }[]>`
      insert into editions (organization_id, name, type, date, capacity)
      values (${organizationId}, 'IH pleine', 'inhouse', '2026-11-27', 1) returning id`;
    const input = { editionId: edition?.id ?? '', role: 'TOP' } as const;

    const results = await Promise.allSettled([
      executeCommand(services, { userId: adminId, organizationId }, register, input),
      executeCommand(services, { userId: memberId, organizationId }, register, input),
    ]);

    expect(results.map((r) => r.status).toSorted()).toEqual(['fulfilled', 'rejected']);
    expect(results.find((r) => r.status === 'rejected')?.reason).toMatchObject({
      reason: 'edition_full',
    });
    expect(await harness.registrations(organizationId, input.editionId)).toHaveLength(1);
  });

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

describe('deux admins changent les chaînes suivies en même temps (ADR 0009)', () => {
  const twitch = { exists: () => Promise.resolve(true) };
  const listOf = (organizationId: string) =>
    services.unitOfWork.run(organizationId, ({ followedChannels }) =>
      followedChannels.list(organizationId),
    );

  it('une chaîne ajoutée deux fois n’est suivie qu’une fois', async () => {
    const { organizationId, adminId } = await seed();
    const actor = { userId: adminId, organizationId };

    const results = await Promise.allSettled([
      executeCommand(services, actor, followChannel(twitch), { channel: 'arrakis_esport' }),
      executeCommand(services, actor, followChannel(twitch), { channel: 'Arrakis_Esport' }),
    ]);

    expect(results.find((r) => r.status === 'rejected')?.reason).toMatchObject({
      reason: 'already_done',
    });
    expect(await listOf(organizationId)).toEqual(['arrakis_esport']);
  });

  it('un seul des deux ordres est écrit, l’autre est refusé', async () => {
    const { organizationId, adminId } = await seed();
    const actor = { userId: adminId, organizationId };
    const before = ['un', 'deux', 'trois'];
    for (const channel of before) {
      await executeCommand(services, actor, followChannel(twitch), { channel });
    }

    const orders = [
      ['deux', 'un', 'trois'],
      ['trois', 'un', 'deux'],
    ];
    const results = await Promise.allSettled(
      orders.map((after) =>
        executeCommand(services, actor, reorderFollowedChannels, { before, after }),
      ),
    );

    expect(results.find((r) => r.status === 'rejected')?.reason).toMatchObject({
      reason: 'stale_version',
    });
    const written = results.findIndex((r) => r.status === 'fulfilled');
    expect(await listOf(organizationId)).toEqual(orders[written]);
  });
});

describe('personnaliser sa carte (ADR 0055)', () => {
  it('refuse un profil archivé : ce n’est plus une carte', async () => {
    const { organizationId, memberId } = await seed();
    await harness.connectDiscord(memberId, { id: '900000000000000051', name: 'Ancien' });
    await sql`
      update players set archived = true, discord_user_id = '900000000000000051'
      where organization_id = ${organizationId} and id = ${ZEPHYR_ID}`;

    await expect(
      executeCommand(services, { userId: memberId, organizationId }, customizeCard, {
        title: null,
      }),
    ).rejects.toMatchObject({ reason: 'not_found' });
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

describe('le récap que lit le site (ADR 0050)', () => {
  it('suit le MVP de soirée changé, puis retiré, sans publier', async () => {
    const { organizationId, adminId } = await seed();
    await sql`
      insert into publications (organization_id, edition_id, published_by, match_ids)
      values (${organizationId}, ${LEAGUE_ID}, ${adminId}, ${[MATCH_ID]}::uuid[])`;
    /** La vue que lisent la page du récap et le dernier récap de l'accueil. */
    const recapMvp = async () => {
      const [recap] = await sql<{ event_mvp_player_id: string | null }[]>`
        select event_mvp_player_id from recap_view where organization_id = ${organizationId}`;
      return recap?.event_mvp_player_id;
    };
    const change = (version: number, eventMvpPlayerId: string | null) =>
      executeCommand(services, { userId: adminId, organizationId }, changeEventMvp, {
        editionId: LEAGUE_ID,
        version,
        eventMvpPlayerId,
      });

    await change(1, SIROCCO_ID);
    expect(await recapMvp()).toBe(SIROCCO_ID);

    await change(2, null);
    expect(await recapMvp()).toBeNull();
  });
});
