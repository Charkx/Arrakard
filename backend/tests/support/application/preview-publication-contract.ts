import { describe, expect, it } from 'vitest';
import { readPublicationPreview } from '#application/index.ts';
import type { CommandHarness } from './command-harness.ts';
import { BRISE_ID, LEAGUE_ID, OFF_SEASON_ID, SIROCCO_ID, ZEPHYR_ID } from './fixture.ts';

/** Un identifiant qu'aucune édition ne porte. */
const UNKNOWN_EDITION = '00000000-0000-4000-8000-0000000000ee';

/**
 * L'aperçu d'une publication (ADR 0012), lu par un admin, contre chaque
 * implémentation des ports : la même suite, en mémoire et sur Postgres.
 */
export function describePreviewPublicationContract(
  name: string,
  harness: () => CommandHarness,
): void {
  describe(`aperçu d’une publication : ${name}`, () => {
    it('un admin lit la note et le palier avant et après, des joueurs des brouillons', async () => {
      const { services, seed, addDraftMatch } = harness();
      const { organizationId, adminId } = await seed();
      await addDraftMatch(organizationId, LEAGUE_ID);

      const preview = await readPublicationPreview(
        services,
        { userId: adminId, organizationId },
        { editionId: LEAGUE_ID },
      );

      expect(preview).toMatchObject({ editionId: LEAGUE_ID, version: 1 });
      expect(preview.players.map((p) => p.playerId)).toEqual([ZEPHYR_ID, SIROCCO_ID].toSorted());
      for (const row of preview.players) {
        expect(row.ratingBefore).toEqual(expect.any(Number));
        expect(row.ratingAfter).toEqual(expect.any(Number));
        expect(row.tierAfter).toEqual(expect.any(String));
      }
    });

    it('lire l’aperçu ne publie rien et n’écrit rien au journal', async () => {
      const { services, seed, addDraftMatch, publishedMatchIds, commandLog } = harness();
      const { organizationId, adminId } = await seed();
      await addDraftMatch(organizationId, LEAGUE_ID);
      const before = await publishedMatchIds(organizationId);

      await readPublicationPreview(
        services,
        { userId: adminId, organizationId },
        { editionId: LEAGUE_ID },
      );

      expect(await publishedMatchIds(organizationId)).toEqual(before);
      expect(await commandLog(organizationId)).toEqual([]);
    });

    it('sans brouillon, l’aperçu est vide, pas une erreur', async () => {
      const { services, seed } = harness();
      const { organizationId, adminId } = await seed();

      const preview = await readPublicationPreview(
        services,
        { userId: adminId, organizationId },
        { editionId: LEAGUE_ID },
      );

      expect(preview).toEqual({
        editionId: LEAGUE_ID,
        version: 1,
        winnerTeam: null,
        eventMvpPlayerId: ZEPHYR_ID,
        editionPlayerIds: [ZEPHYR_ID, SIROCCO_ID],
        players: [],
      });
    });

    it('donne tous les joueurs de l’édition, publiés ou en brouillon : ceux qui peuvent être MVP', async () => {
      const { services, seed, addDraftMatch, addPublishedMatch } = harness();
      const { organizationId, adminId } = await seed();
      await addPublishedMatch(organizationId, OFF_SEASON_ID, BRISE_ID);
      await addDraftMatch(organizationId, OFF_SEASON_ID);

      const { editionPlayerIds } = await readPublicationPreview(
        services,
        { userId: adminId, organizationId },
        { editionId: OFF_SEASON_ID },
      );

      expect(editionPlayerIds).toEqual([ZEPHYR_ID, SIROCCO_ID, BRISE_ID]);
    });

    it('les brouillons d’une autre édition n’y entrent pas', async () => {
      const { services, seed, addDraftMatch } = harness();
      const { organizationId, adminId } = await seed();
      await addDraftMatch(organizationId, OFF_SEASON_ID);

      const preview = await readPublicationPreview(
        services,
        { userId: adminId, organizationId },
        { editionId: LEAGUE_ID },
      );

      expect(preview.players).toEqual([]);
    });

    it('un membre qui n’est pas admin est refusé', async () => {
      const { services, seed, addDraftMatch } = harness();
      const { organizationId, memberId } = await seed();
      await addDraftMatch(organizationId, LEAGUE_ID);

      await expect(
        readPublicationPreview(
          services,
          { userId: memberId, organizationId },
          { editionId: LEAGUE_ID },
        ),
      ).rejects.toMatchObject({ reason: 'forbidden' });
    });

    it('l’admin d’une autre organisation ne lit pas ses brouillons', async () => {
      const { services, seed, addDraftMatch } = harness();
      const { organizationId, otherOrganizationId, otherAdminId } = await seed();
      await addDraftMatch(organizationId, LEAGUE_ID);

      await expect(
        readPublicationPreview(
          services,
          { userId: otherAdminId, organizationId: otherOrganizationId },
          { editionId: LEAGUE_ID },
        ),
      ).rejects.toMatchObject({ reason: 'not_found' });
    });

    it('une édition inconnue est introuvable', async () => {
      const { services, seed } = harness();
      const { organizationId, adminId } = await seed();

      await expect(
        readPublicationPreview(
          services,
          { userId: adminId, organizationId },
          { editionId: UNKNOWN_EDITION },
        ),
      ).rejects.toMatchObject({ reason: 'not_found' });
    });
  });
}
