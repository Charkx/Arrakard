import { describe, expect, it } from 'vitest';
import {
  archiveEdition,
  closeSeason,
  createEdition,
  executeCommand,
  linkDiscordAccount,
  register,
  unregister,
  updateEdition,
  type EditionDetails,
} from '#application/index.ts';
import type { CommandHarness } from './command-harness.ts';
import { BRISE_ID, SEASON_ID } from './fixture.ts';

/** Cinq jours après l'heure des tests (`NOW`). */
const IH: EditionDetails = {
  name: 'IH #10',
  type: 'inhouse',
  date: '2026-11-27',
  seasonId: SEASON_ID,
  prestige: 'normal',
  location: null,
  url: null,
  subtitle: null,
  description: null,
  bannerPattern: null,
  streamed: false,
  capacity: null,
  arrakisWon: null,
  participantIds: [],
};

const MEMBER_DISCORD = { id: '900000000000000011', name: 'membre.essai' };
const ADMIN_DISCORD = { id: '900000000000000012', name: 'admin.essai' };

/**
 * S'inscrire et se désinscrire (cas d'usage J3, ADR 0054), contre chaque
 * implémentation des ports. Ce sont les seules commandes ouvertes à un membre.
 */
export function describeRegistrationContract(name: string, harness: () => CommandHarness): void {
  /** Une In House à venir, avec un membre et un admin connectés par Discord. */
  async function start(details: Partial<EditionDetails> = {}) {
    const h = harness();
    const { organizationId, adminId, memberId, otherAdminId } = await h.seed();
    await h.connectDiscord(memberId, MEMBER_DISCORD);
    await h.connectDiscord(adminId, ADMIN_DISCORD);
    const admin = { userId: adminId, organizationId };
    const { editionId } = await executeCommand(h.services, admin, createEdition, {
      ...IH,
      ...details,
    });
    return {
      h,
      organizationId,
      admin,
      member: { userId: memberId, organizationId },
      outsider: { userId: otherAdminId, organizationId },
      editionId,
      registered: () => h.registrations(organizationId, editionId),
    };
  }

  describe(`s’inscrire, se désinscrire : ${name}`, () => {
    it('un membre sans carte s’inscrit sous son nom Discord, avec le rôle qu’il souhaite', async () => {
      const { h, member, editionId, registered } = await start();

      const outcome = await executeCommand(h.services, member, register, {
        editionId,
        role: 'FILL',
      });

      expect(outcome).toEqual({ editionId, role: 'FILL' });
      expect(await registered()).toEqual([
        { discordUserId: MEMBER_DISCORD.id, pseudo: 'membre.essai', role: 'FILL' },
      ]);
    });

    it('avec une carte liée, c’est encore son nom Discord qui est enregistré, jamais son pseudo', async () => {
      const { h, admin, member, editionId, registered } = await start();
      await executeCommand(h.services, admin, linkDiscordAccount, {
        playerId: BRISE_ID,
        discordUserId: MEMBER_DISCORD.id,
      });

      await executeCommand(h.services, member, register, { editionId, role: 'MID' });

      expect(await registered()).toEqual([
        { discordUserId: MEMBER_DISCORD.id, pseudo: 'membre.essai', role: 'MID' },
      ]);
    });

    it('le journal retient qui s’est inscrit ; l’édition garde sa version', async () => {
      const { h, organizationId, member, editionId } = await start();

      await executeCommand(h.services, member, register, { editionId, role: 'TOP' });

      const log = await h.commandLog(organizationId);
      expect(log.find((entry) => entry.command === 'register')).toMatchObject({
        actorUserId: member.userId,
        input: { editionId, role: 'TOP' },
      });
      expect(await h.edition(organizationId, editionId)).toMatchObject({ version: 1 });
    });

    it('s’inscrire de nouveau change le rôle, sans deuxième inscription', async () => {
      const { h, member, editionId, registered } = await start();
      await executeCommand(h.services, member, register, { editionId, role: 'TOP' });

      await executeCommand(h.services, member, register, { editionId, role: 'SUP' });

      expect((await registered()).map((r) => r.role)).toEqual(['SUP']);
    });

    it('se désinscrire ne retire que sa propre inscription', async () => {
      const { h, admin, member, editionId, registered } = await start();
      await executeCommand(h.services, admin, register, { editionId, role: 'ADC' });
      await executeCommand(h.services, member, register, { editionId, role: 'TOP' });

      const outcome = await executeCommand(h.services, member, unregister, { editionId });

      expect(outcome).toEqual({ editionId });
      expect((await registered()).map((r) => r.pseudo)).toEqual(['admin.essai']);
    });

    it('refuse de se désinscrire à qui n’est pas inscrit', async () => {
      const { h, member, editionId } = await start();

      await expect(
        executeCommand(h.services, member, unregister, { editionId }),
      ).rejects.toMatchObject({ reason: 'already_done' });
    });

    it('une édition pleine refuse un nouvel inscrit, mais laisse changer de rôle', async () => {
      const { h, admin, member, editionId, registered } = await start({ capacity: 1 });
      await executeCommand(h.services, admin, register, { editionId, role: 'ADC' });

      await expect(
        executeCommand(h.services, member, register, { editionId, role: 'TOP' }),
      ).rejects.toMatchObject({ reason: 'edition_full' });
      await executeCommand(h.services, admin, register, { editionId, role: 'JGL' });

      expect((await registered()).map((r) => [r.pseudo, r.role])).toEqual([['admin.essai', 'JGL']]);
    });

    it('une désinscription libère la place', async () => {
      const { h, admin, member, editionId, registered } = await start({ capacity: 1 });
      await executeCommand(h.services, admin, register, { editionId, role: 'ADC' });
      await executeCommand(h.services, admin, unregister, { editionId });

      await executeCommand(h.services, member, register, { editionId, role: 'TOP' });

      expect((await registered()).map((r) => r.pseudo)).toEqual(['membre.essai']);
    });

    it.each([
      ['le jour même', { date: '2026-11-22' }],
      ['passée', { date: '2026-11-01' }],
      ['d’un autre type qu’une In House', { type: 'tournament' }],
    ] as const)('refuse une édition %s', async (_case, details) => {
      const { h, member, editionId, registered } = await start(details);

      await expect(
        executeCommand(h.services, member, register, { editionId, role: 'TOP' }),
      ).rejects.toMatchObject({ reason: 'conflict' });
      expect(await registered()).toEqual([]);
    });

    it('le jour est celui de Paris : à 23 h 30 UTC la veille, il est trop tard', async () => {
      const { h, member, editionId } = await start();
      const services = { ...h.services, clock: { now: () => new Date('2026-11-26T23:30:00Z') } };

      await expect(
        executeCommand(services, member, register, { editionId, role: 'TOP' }),
      ).rejects.toMatchObject({ reason: 'conflict' });
    });

    it('une fois l’édition commencée, on ne se désinscrit plus', async () => {
      const { h, member, editionId, registered } = await start();
      await executeCommand(h.services, member, register, { editionId, role: 'TOP' });
      const services = { ...h.services, clock: { now: () => new Date('2026-11-27T20:00:00Z') } };

      await expect(
        executeCommand(services, member, unregister, { editionId }),
      ).rejects.toMatchObject({ reason: 'conflict' });
      expect(await registered()).toHaveLength(1);
    });

    it('refuse une édition dont un match est déjà publié', async () => {
      const { h, organizationId, member, editionId } = await start();
      await h.addPublishedMatch(organizationId, editionId, BRISE_ID);

      await expect(
        executeCommand(h.services, member, register, { editionId, role: 'TOP' }),
      ).rejects.toMatchObject({ reason: 'conflict' });
    });

    it('un match en brouillon ne ferme pas les inscriptions', async () => {
      const { h, organizationId, member, editionId, registered } = await start();
      await h.addDraftMatch(organizationId, editionId);

      await executeCommand(h.services, member, register, { editionId, role: 'TOP' });

      expect(await registered()).toHaveLength(1);
    });

    it('refuse une édition d’une saison clôturée', async () => {
      const { h, admin, member, editionId } = await start();
      await executeCommand(h.services, admin, closeSeason, { seasonId: SEASON_ID });

      await expect(
        executeCommand(h.services, member, register, { editionId, role: 'TOP' }),
      ).rejects.toMatchObject({ reason: 'season_closed' });
    });

    it('une édition archivée ou inconnue est introuvable', async () => {
      const { h, admin, member, editionId } = await start();
      await executeCommand(h.services, admin, archiveEdition, { editionId, version: 1 });

      for (const id of [editionId, crypto.randomUUID()]) {
        await expect(
          executeCommand(h.services, member, register, { editionId: id, role: 'TOP' }),
        ).rejects.toMatchObject({ reason: 'not_found' });
      }
    });

    it('refuse qui n’est pas sur le serveur Discord de l’organisation', async () => {
      const { h, outsider, editionId, registered } = await start();
      await h.connectDiscord(outsider.userId, { id: '900000000000000013', name: 'ailleurs' });

      await expect(
        executeCommand(h.services, outsider, register, { editionId, role: 'TOP' }),
      ).rejects.toMatchObject({ reason: 'forbidden' });
      expect(await registered()).toEqual([]);
    });

    it('refuse un membre dont le compte n’a pas d’identité Discord', async () => {
      const h = harness();
      const { organizationId, adminId, memberId } = await h.seed();
      const { editionId } = await executeCommand(
        h.services,
        { userId: adminId, organizationId },
        createEdition,
        IH,
      );

      await expect(
        executeCommand(h.services, { userId: memberId, organizationId }, register, {
          editionId,
          role: 'TOP',
        }),
      ).rejects.toMatchObject({ reason: 'forbidden' });
    });

    it('un membre ne gagne aucun droit d’admin', async () => {
      const { h, member, editionId } = await start();
      await executeCommand(h.services, member, register, { editionId, role: 'TOP' });

      await expect(
        executeCommand(h.services, member, updateEdition, { ...IH, editionId, version: 1 }),
      ).rejects.toMatchObject({ reason: 'forbidden' });
    });
  });
}
