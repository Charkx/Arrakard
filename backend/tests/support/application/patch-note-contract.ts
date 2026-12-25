import { describe, expect, it } from 'vitest';
import {
  closeSeason,
  createEdition,
  executeCommand,
  openSeason,
  publishPatchNote,
  readPublicationPreview,
  type CommandServices,
  type CreateEditionInput,
  type PublishPatchNoteInput,
} from '#application/index.ts';
import { NOW, type CommandHarness } from './command-harness.ts';
import { BRISE_ID, SEASON_ID, SIROCCO_ID, ZEPHYR_ID } from './fixture.ts';

export const PATCH_NOTE: PublishPatchNoteInput = {
  rules: 'e1_e2',
  title: 'Les In House sortent de la note',
  reason: 'Une soirée se joue pour le plaisir.',
  changeBefore: 'Les In House comptent',
  changeAfter: 'Les In House ne comptent plus',
};

/** Une soirée In House de la saison d'essai. */
export const INHOUSE: CreateEditionInput = {
  name: 'IH d’essai',
  subtitle: null,
  type: 'inhouse',
  date: '2026-04-01',
  seasonId: SEASON_ID,
  prestige: 'normal',
  location: null,
  url: null,
  description: null,
  bannerPattern: null,
  streamed: false,
  capacity: null,
  arrakisWon: null,
  participantIds: [],
};

/** Le lendemain de `NOW` : la seconde commande d'un test est vraiment après la première. */
const TOMORROW = new Date('2026-11-23T20:00:00.000Z');

/** Le jeu d'essai, plus une soirée In House publiée, dans la saison, où seule Brise joue. */
export async function seedWithInhouse(h: CommandHarness) {
  const seeded = await h.seed();
  const { organizationId, adminId } = seeded;
  const admin = { userId: adminId, organizationId };
  const { editionId: inhouseId } = await executeCommand(h.services, admin, createEdition, INHOUSE);
  await h.addPublishedMatch(organizationId, inhouseId, BRISE_ID);
  const tomorrow: CommandServices = { ...h.services, clock: { now: () => TOMORROW } };
  return { ...h, ...seeded, admin, tomorrow };
}

/**
 * Publier une note de patch (ADR 0060), contre chaque implémentation des ports. La
 * formule d'origine du jeu d'essai est `v1`. Brise n'y joue qu'en In House : elle a une
 * note avec `v1`, aucune avec `e1_e2`.
 */
export function describePatchNoteContract(name: string, harness: () => CommandHarness): void {
  const start = () => seedWithInhouse(harness());

  describe(`publier une note de patch : ${name}`, () => {
    it('la formule entre en vigueur : la note de patch est écrite, datée, signée et journalisée', async () => {
      const { services, admin, organizationId, adminId, patchNotes, commandLog } = await start();

      const outcome = await executeCommand(services, admin, publishPatchNote, PATCH_NOTE);

      expect(outcome).toEqual({
        patchNoteId: expect.any(String) as string,
        rules: 'e1_e2',
        previousRules: 'v1',
        seasonId: SEASON_ID,
        publishedAt: NOW.toISOString(),
      });
      expect(await patchNotes(organizationId)).toEqual([
        {
          ...PATCH_NOTE,
          id: outcome.patchNoteId,
          seasonId: SEASON_ID,
          publishedAt: NOW.toISOString(),
          publishedBy: adminId,
        },
      ]);
      // La création de l'édition est journalisée à la même heure : l'ordre n'est pas garanti.
      const logged = (await commandLog(organizationId)).filter(
        ({ command }) => command === 'publishPatchNote',
      );
      expect(logged).toHaveLength(1);
      expect(logged[0]).toMatchObject({
        actorUserId: adminId,
        input: PATCH_NOTE,
        outcome,
      });
    });

    it('recalcule la saison active avec la nouvelle formule, et garde l’avant/après de chacun', async () => {
      const { services, admin, organizationId, seasonRatings, patchNoteShifts } = await start();

      const { patchNoteId } = await executeCommand(services, admin, publishPatchNote, PATCH_NOTE);

      const ratings = await seasonRatings(organizationId, SEASON_ID);
      expect([...ratings.keys()].toSorted()).toEqual([ZEPHYR_ID, SIROCCO_ID]);
      const shifts = await patchNoteShifts(organizationId);
      expect(shifts.map((s) => [s.patchNoteId, s.playerId])).toEqual([
        [patchNoteId, ZEPHYR_ID],
        [patchNoteId, SIROCCO_ID],
        [patchNoteId, BRISE_ID],
      ]);
      expect(shifts[2]).toMatchObject({
        dominantRole: 'MID',
        ratingBefore: expect.any(Number) as number,
        ratingAfter: null,
        tierAfter: null,
      });
    });

    it('une saison déjà clôturée garde ses notes', async () => {
      const { services, admin, organizationId, tomorrow, seasonRatings, patchNoteShifts } =
        await start();
      await executeCommand(services, admin, closeSeason, { seasonId: SEASON_ID });
      const frozen = await seasonRatings(organizationId, SEASON_ID);

      const { seasonId } = await executeCommand(tomorrow, admin, publishPatchNote, PATCH_NOTE);

      expect(seasonId).toBeNull();
      expect([...frozen.keys()]).toContain(BRISE_ID);
      expect(await seasonRatings(organizationId, SEASON_ID)).toEqual(frozen);
      expect(await patchNoteShifts(organizationId)).toEqual([]);
    });

    it('une saison clôturée après elle garde la formule de sa clôture', async () => {
      const { services, admin, organizationId, tomorrow, seasonRatings } = await start();
      await executeCommand(services, admin, publishPatchNote, PATCH_NOTE);
      const frozen = await seasonRatings(organizationId, SEASON_ID);
      await executeCommand(tomorrow, admin, closeSeason, { seasonId: SEASON_ID });
      await executeCommand(tomorrow, admin, openSeason, { name: 'Saison 4', year: 2027 });

      const later = { ...tomorrow, clock: { now: () => new Date('2026-11-24T20:00:00.000Z') } };
      await executeCommand(later, admin, publishPatchNote, { ...PATCH_NOTE, rules: 'v1' });

      expect([...frozen.keys()]).not.toContain(BRISE_ID);
      expect(await seasonRatings(organizationId, SEASON_ID)).toEqual(frozen);
    });

    it('refuse la formule déjà en vigueur, d’origine ou publiée, sans rien écrire', async () => {
      const { services, admin, organizationId, tomorrow, patchNotes } = await start();

      await expect(
        executeCommand(services, admin, publishPatchNote, { ...PATCH_NOTE, rules: 'v1' }),
      ).rejects.toMatchObject({ reason: 'already_done' });
      expect(await patchNotes(organizationId)).toEqual([]);

      await executeCommand(services, admin, publishPatchNote, PATCH_NOTE);
      await expect(
        executeCommand(tomorrow, admin, publishPatchNote, PATCH_NOTE),
      ).rejects.toMatchObject({ reason: 'already_done' });
      expect(await patchNotes(organizationId)).toHaveLength(1);
    });

    it('un admin revient à la formule d’avant par une nouvelle note de patch', async () => {
      const { services, admin, organizationId, tomorrow, seasonRatings } = await start();
      await executeCommand(services, admin, publishPatchNote, PATCH_NOTE);

      const outcome = await executeCommand(tomorrow, admin, publishPatchNote, {
        ...PATCH_NOTE,
        rules: 'v1',
      });

      expect(outcome).toMatchObject({ previousRules: 'e1_e2', rules: 'v1' });
      expect([...(await seasonRatings(organizationId, SEASON_ID)).keys()]).toContain(BRISE_ID);
    });

    it('un simple membre ne publie pas de note de patch', async () => {
      const { services, organizationId, memberId, patchNotes } = await start();

      await expect(
        executeCommand(
          services,
          { userId: memberId, organizationId },
          publishPatchNote,
          PATCH_NOTE,
        ),
      ).rejects.toMatchObject({ reason: 'forbidden' });
      expect(await patchNotes(organizationId)).toEqual([]);
    });

    it('ne change pas la formule d’une autre organisation', async () => {
      const { services, admin, otherOrganizationId, otherAdminId, patchNotes } = await start();
      await executeCommand(services, admin, publishPatchNote, PATCH_NOTE);

      const other = { userId: otherAdminId, organizationId: otherOrganizationId };
      const outcome = await executeCommand(services, other, publishPatchNote, PATCH_NOTE);

      expect(outcome).toMatchObject({ previousRules: 'v1', seasonId: null });
      expect(await patchNotes(otherOrganizationId)).toHaveLength(1);
    });

    it('l’aperçu d’une publication suit la formule en vigueur', async () => {
      const { services, admin, organizationId, addDraftMatch } = await start();
      const { editionId } = await executeCommand(services, admin, createEdition, INHOUSE);
      await addDraftMatch(organizationId, editionId);
      await executeCommand(services, admin, publishPatchNote, PATCH_NOTE);

      const { players } = await readPublicationPreview(services, admin, { editionId });

      // Une In House ne compte plus : la publier ne changera aucune note.
      expect(players).toHaveLength(2);
      for (const p of players) expect(p.ratingAfter).toBe(p.ratingBefore);
    });
  });
}
