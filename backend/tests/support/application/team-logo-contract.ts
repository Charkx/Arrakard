import { describe, expect, it } from 'vitest';
import {
  archiveTeam,
  changeTeamLogoAndPurge,
  createTeam,
  executeCommand,
} from '#application/index.ts';
import type { ImageType } from '#domain/index.ts';
import { anImage } from '#support/images.ts';
import type { CommandHarness } from './command-harness.ts';

/**
 * Le logo d'une équipe (ADR 0079), contre chaque implémentation des ports. Le stockage est
 * simulé : il retient les noms de ses images.
 */
export function describeTeamLogoContract(name: string, harness: () => CommandHarness): void {
  async function start() {
    const h = harness();
    const { organizationId, adminId, memberId, otherOrganizationId, otherAdminId } = await h.seed();
    const stored = new Set<string>();
    const errors: string[] = [];
    const storage = { putFails: false, removeFails: false };
    const services = {
      ...h.services,
      files: {
        nameFor: (teamId: string, image: Uint8Array, type: ImageType) =>
          Promise.resolve(`${teamId}/${String(image.at(-1)).padStart(32, '0')}.${type}`),
        put(file: string) {
          if (storage.putFails) return Promise.reject(new Error('Stockage en panne.'));
          stored.add(file);
          return Promise.resolve();
        },
        remove(files: readonly string[]) {
          if (storage.removeFails) return Promise.reject(new Error('Stockage en panne.'));
          for (const file of files) stored.delete(file);
          return Promise.resolve();
        },
      },
      reportError: (context: string) => {
        errors.push(context);
      },
    };
    const admin = { userId: adminId, organizationId };
    const { teamId } = await executeCommand(h.services, admin, createTeam, {
      tag: 'ARK',
      name: 'Arrakis',
      divisions: [],
    });
    return {
      services,
      storage,
      stored,
      errors,
      admin,
      member: { userId: memberId, organizationId },
      otherAdmin: { userId: otherAdminId, organizationId: otherOrganizationId },
      teamId,
      change: (image: Uint8Array<ArrayBuffer> | null, actor = admin) =>
        changeTeamLogoAndPurge(services, actor, { teamId, image }),
      logoFile: async () => (await h.team(organizationId, teamId))?.logoFile,
      journal: () => h.commandLog(organizationId),
    };
  }

  describe(`logo d’équipe : ${name}`, () => {
    it('un admin envoie un logo : il est déposé, et l’équipe le porte', async () => {
      const { change, stored, logoFile, teamId } = await start();

      const { file } = await change(anImage('webp', 32, 1));

      expect(file).toBe(`${teamId}/00000000000000000000000000000001.webp`);
      expect(await logoFile()).toBe(file);
      expect([...stored]).toEqual([file]);
    });

    it('un nouveau logo remplace l’ancien, dont l’image est supprimée', async () => {
      const { change, stored, logoFile } = await start();
      await change(anImage('webp', 32, 1));

      const { file } = await change(anImage('png', 32, 2));

      expect(await logoFile()).toBe(file);
      expect([...stored]).toEqual([file]);
    });

    it('renvoyer le même logo le garde, au lieu de le supprimer', async () => {
      const { change, stored, logoFile } = await start();
      const { file } = await change(anImage('webp', 32, 1));

      await change(anImage('webp', 32, 1));

      expect(await logoFile()).toBe(file);
      expect([...stored]).toEqual([file]);
    });

    it('un admin retire le logo, et l’image avec', async () => {
      const { change, stored, logoFile } = await start();
      await change(anImage('webp', 32, 1));

      await change(null);

      expect(await logoFile()).toBeNull();
      expect(stored.size).toBe(0);
    });

    it('un fichier trop lourd est refusé, sans rien déposer', async () => {
      const { change, stored, logoFile } = await start();

      await expect(change(anImage('png', 524_289))).rejects.toMatchObject({
        reason: 'conflict',
        message: 'Ce logo est trop lourd : 512 Kio au plus.',
      });
      expect(await logoFile()).toBeNull();
      expect(stored.size).toBe(0);
    });

    it('un fichier d’un autre type est refusé, sans rien déposer', async () => {
      const { change, stored } = await start();

      await expect(change(new TextEncoder().encode('<svg/>'))).rejects.toMatchObject({
        reason: 'conflict',
        message: 'Ce fichier n’est pas une image PNG, JPEG ou WebP.',
      });
      expect(stored.size).toBe(0);
    });

    it('un simple membre ne change pas le logo, et rien n’est déposé', async () => {
      const { change, member, stored } = await start();

      await expect(change(anImage('webp'), member)).rejects.toMatchObject({ reason: 'forbidden' });
      expect(stored.size).toBe(0);
    });

    it('l’équipe d’une autre organisation est introuvable', async () => {
      const { change, otherAdmin, stored } = await start();

      await expect(change(anImage('webp'), otherAdmin)).rejects.toMatchObject({
        reason: 'not_found',
      });
      expect(stored.size).toBe(0);
    });

    it('le logo d’une équipe archivée ne change plus', async () => {
      const { change, services, admin, teamId } = await start();
      await executeCommand(services, admin, archiveTeam, { teamId });

      await expect(change(anImage('webp'))).rejects.toMatchObject({ reason: 'conflict' });
    });

    it('une panne au dépôt garde le logo d’avant', async () => {
      const { change, storage, logoFile } = await start();
      const { file } = await change(anImage('webp', 32, 1));
      storage.putFails = true;

      await expect(change(anImage('webp', 32, 2))).rejects.toThrow('Stockage en panne.');

      expect(await logoFile()).toBe(file);
    });

    it('une panne à la suppression ne défait pas le retrait, et se note', async () => {
      const { change, storage, logoFile, errors } = await start();
      await change(anImage('webp', 32, 1));
      storage.removeFails = true;

      await change(null);

      expect(await logoFile()).toBeNull();
      expect(errors).toEqual(['changeTeamLogo']);
    });

    it('un logo remis avant que son image soit supprimée la garde', async () => {
      const { change, services, admin, teamId, stored, logoFile } = await start();
      const first = await change(anImage('webp', 32, 1));
      // Un autre admin remet le premier logo juste après la commande, avant la suppression.
      let putBack = false;
      const unitOfWork: typeof services.unitOfWork = {
        async run(organizationId, work) {
          const outcome = await services.unitOfWork.run(organizationId, work);
          if (!putBack) {
            putBack = true;
            await change(anImage('webp', 32, 1));
          }
          return outcome;
        },
      };

      await changeTeamLogoAndPurge({ ...services, unitOfWork }, admin, {
        teamId,
        image: anImage('webp', 32, 2),
      });

      expect(await logoFile()).toBe(first.file);
      expect([...stored]).toEqual([first.file]);
    });

    it('le journal garde le nom de l’image, jamais ses octets', async () => {
      const { change, journal, teamId } = await start();

      const { file } = await change(anImage('webp', 32, 1));

      // L'horloge des tests est fixe : l'ordre du journal ne dit pas quelle commande est la dernière.
      const entry = (await journal()).find(({ command }) => command === 'changeTeamLogo');
      expect(entry?.input).toEqual({ teamId });
      expect(entry?.outcome).toMatchObject({ file });
    });
  });
}
