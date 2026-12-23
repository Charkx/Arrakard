import { describe, expect, it } from 'vitest';
import { executeCommand, mergePlayers, publishEdition } from '#application/index.ts';
import { NOW, type CommandHarness } from './command-harness.ts';
import { BRISE_ID, LEAGUE_ID, MATCH_ID, OFF_SEASON_ID, SIROCCO_ID, ZEPHYR_ID } from './fixture.ts';

/**
 * La publication des brouillons d'une édition (ADR 0012), contre chaque
 * implémentation des ports : la même suite, en mémoire et sur Postgres.
 */
export function describePublishEditionContract(name: string, harness: () => CommandHarness): void {
  describe(`publier une édition : ${name}`, () => {
    it('un brouillon n’est pas lu par le recalcul : il ne compte dans aucune note', async () => {
      const { seed, addDraftMatch, publishedMatchIds } = harness();
      const { organizationId } = await seed();

      await addDraftMatch(organizationId, LEAGUE_ID);

      expect(await publishedMatchIds(organizationId)).toEqual([MATCH_ID]);
    });

    it('publier rend les brouillons de l’édition visibles du recalcul', async () => {
      const { services, seed, addDraftMatch, publishedMatchIds } = harness();
      const { organizationId, adminId } = await seed();
      const draftId = await addDraftMatch(organizationId, LEAGUE_ID);

      await executeCommand(services, { userId: adminId, organizationId }, publishEdition, {
        editionId: LEAGUE_ID,
        version: 1,
      });

      expect((await publishedMatchIds(organizationId)).toSorted()).toEqual(
        [MATCH_ID, draftId].toSorted(),
      );
    });

    it('la publication est un fait : quelle édition, quels matchs, quand, par qui', async () => {
      const { services, seed, addDraftMatch, publications } = harness();
      const { organizationId, adminId } = await seed();
      const draftId = await addDraftMatch(organizationId, LEAGUE_ID);

      const outcome = await executeCommand(
        services,
        { userId: adminId, organizationId },
        publishEdition,
        { editionId: LEAGUE_ID, version: 1 },
      );

      expect(await publications(organizationId)).toEqual([
        {
          editionId: LEAGUE_ID,
          matchIds: [draftId],
          publishedAt: NOW.toISOString(),
          publishedBy: adminId,
          designatesEventMvp: false,
        },
      ]);
      expect(outcome).toMatchObject({ editionId: LEAGUE_ID, matchIds: [draftId], version: 2 });
    });

    it('chaque publication a son récap, recalculé à chaque commande', async () => {
      const { services, seed, addDraftMatch, recaps } = harness();
      const { organizationId, adminId } = await seed();
      const admin = { userId: adminId, organizationId };
      await addDraftMatch(organizationId, LEAGUE_ID);

      const { publicationId } = await executeCommand(services, admin, publishEdition, {
        editionId: LEAGUE_ID,
        version: 1,
        eventMvpPlayerId: ZEPHYR_ID,
      });

      const [recap, ...others] = await recaps(organizationId);
      expect(others).toEqual([]);
      expect(recap).toMatchObject({
        publicationId,
        editionId: LEAGUE_ID,
        eventMvpPlayerId: ZEPHYR_ID,
        newcomerCount: 0,
      });

      // La fusion change le profil du MVP : le récap suit.
      await executeCommand(services, admin, mergePlayers, {
        absorbedId: ZEPHYR_ID,
        keptId: BRISE_ID,
      });

      expect(await recaps(organizationId)).toMatchObject([
        { publicationId, eventMvpPlayerId: BRISE_ID, newcomerCount: 0 },
      ]);
    });

    it('le MVP désigné est celui de l’édition, et de ce récap', async () => {
      const { services, seed, addDraftMatch, eventMvp, publications, recaps } = harness();
      const { organizationId, adminId } = await seed();
      await addDraftMatch(organizationId, LEAGUE_ID);

      await executeCommand(services, { userId: adminId, organizationId }, publishEdition, {
        editionId: LEAGUE_ID,
        version: 1,
        eventMvpPlayerId: SIROCCO_ID,
      });

      expect(await eventMvp(organizationId, LEAGUE_ID)).toBe(SIROCCO_ID);
      expect(await publications(organizationId)).toMatchObject([{ designatesEventMvp: true }]);
      expect(await recaps(organizationId)).toMatchObject([{ eventMvpPlayerId: SIROCCO_ID }]);
    });

    it('sans MVP désigné, l’édition garde le sien, et ce récap n’en a pas', async () => {
      const { services, seed, addDraftMatch, eventMvp, recaps } = harness();
      const { organizationId, adminId } = await seed();
      await addDraftMatch(organizationId, LEAGUE_ID);

      await executeCommand(services, { userId: adminId, organizationId }, publishEdition, {
        editionId: LEAGUE_ID,
        version: 1,
      });

      expect(await eventMvp(organizationId, LEAGUE_ID)).toBe(ZEPHYR_ID);
      expect(await recaps(organizationId)).toMatchObject([{ eventMvpPlayerId: null }]);
    });

    it('un joueur d’un match déjà publié de l’édition peut être désigné', async () => {
      const { services, seed, addDraftMatch, addPublishedMatch, eventMvp } = harness();
      const { organizationId, adminId } = await seed();
      await addPublishedMatch(organizationId, LEAGUE_ID, BRISE_ID);
      await addDraftMatch(organizationId, LEAGUE_ID);

      await executeCommand(services, { userId: adminId, organizationId }, publishEdition, {
        editionId: LEAGUE_ID,
        version: 1,
        eventMvpPlayerId: BRISE_ID,
      });

      expect(await eventMvp(organizationId, LEAGUE_ID)).toBe(BRISE_ID);
    });

    it('un MVP qui n’a pas joué l’édition est refusé, et rien n’est publié', async () => {
      const { services, seed, addDraftMatch, addPublishedMatch, eventMvp, publications } =
        harness();
      const { organizationId, adminId } = await seed();
      // Brise a joué, mais une autre édition.
      await addPublishedMatch(organizationId, OFF_SEASON_ID, BRISE_ID);
      await addDraftMatch(organizationId, LEAGUE_ID);

      await expect(
        executeCommand(services, { userId: adminId, organizationId }, publishEdition, {
          editionId: LEAGUE_ID,
          version: 1,
          eventMvpPlayerId: BRISE_ID,
        }),
      ).rejects.toMatchObject({ reason: 'conflict' });
      expect(await eventMvp(organizationId, LEAGUE_ID)).toBe(ZEPHYR_ID);
      expect(await publications(organizationId)).toEqual([]);
    });

    it('publier une édition sans brouillon est refusé, et rien n’est écrit', async () => {
      const { services, seed, edition, publications, commandLog } = harness();
      const { organizationId, adminId } = await seed();

      await expect(
        executeCommand(services, { userId: adminId, organizationId }, publishEdition, {
          editionId: LEAGUE_ID,
          version: 1,
        }),
      ).rejects.toMatchObject({ reason: 'nothing_to_publish' });
      expect(await edition(organizationId, LEAGUE_ID)).toEqual({ version: 1, closedAt: null });
      expect(await publications(organizationId)).toEqual([]);
      expect(await commandLog(organizationId)).toEqual([]);
    });

    it('une version périmée est refusée comme périmée, et le brouillon le reste', async () => {
      const { services, seed, addDraftMatch, publishedMatchIds } = harness();
      const { organizationId, adminId } = await seed();
      await addDraftMatch(organizationId, LEAGUE_ID);

      await expect(
        executeCommand(services, { userId: adminId, organizationId }, publishEdition, {
          editionId: LEAGUE_ID,
          version: 7,
        }),
      ).rejects.toMatchObject({ reason: 'stale_version' });
      expect(await publishedMatchIds(organizationId)).toEqual([MATCH_ID]);
    });

    it('une édition inconnue est introuvable', async () => {
      const { services, seed } = harness();
      const { organizationId, adminId } = await seed();

      await expect(
        executeCommand(services, { userId: adminId, organizationId }, publishEdition, {
          editionId: '00000000-0000-4000-8000-00000000b0ff',
          version: 1,
        }),
      ).rejects.toMatchObject({ reason: 'not_found' });
    });
  });
}
