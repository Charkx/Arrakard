import { beforeEach, describe, expect, it } from 'vitest';
import {
  changeMyPhoto,
  executeCommand,
  linkDiscordAccount,
  linkDiscordAccountAndPurge,
  mergePlayers,
  syncDiscordRoleAndPhoto,
  type DiscordPhoto,
} from '#application/index.ts';
import type { CommandHarness } from './command-harness.ts';
import { BRISE_ID, SIROCCO_ID, ZEPHYR_ID } from './fixture.ts';

const DISCORD = { id: '900000000000000071', name: 'zephyr.essai' };
const OTHER_DISCORD = { id: '900000000000000072', name: 'brise.essai' };
const HASH = '0123456789abcdef0123456789abcdef';
const NEW_HASH = 'fedcba9876543210fedcba9876543210';
const SERVER = { guildId: '1', adminRoleId: '2' };

const avatarUrl = (hash: string, account = DISCORD.id) =>
  `https://cdn.discordapp.com/avatars/${account}/${hash}.png`;

/**
 * La photo Discord d'un joueur (ADR 0075), contre chaque implémentation des ports. Discord et
 * le stockage sont simulés : le premier donne une image, le second retient ce qu'il contient.
 */
export function describePhotoContract(name: string, harness: () => CommandHarness): void {
  /** Un simple membre, sa photo chez Discord, et son compte lié à la carte de Zéphyr. */
  async function start({ linked = true } = {}) {
    const h = harness();
    const { organizationId, adminId, memberId, otherAdminId } = await h.seed();
    await h.setDiscordServer(organizationId, SERVER);
    await h.connectDiscord(memberId, DISCORD);
    await h.setDiscordAvatar(memberId, avatarUrl(HASH));

    const stored = new Set<string>();
    const downloads: DiscordPhoto[] = [];
    const errors: string[] = [];
    const discord: { fails: boolean; during: () => Promise<unknown>; member: boolean } = {
      fails: false,
      during: () => Promise.resolve(),
      member: true,
    };
    const storage = { fails: false };
    const time = { now: h.services.clock.now() };
    const services = {
      ...h.services,
      clock: { now: () => time.now },
      discord: {
        guildMember: () =>
          Promise.resolve(discord.member ? { discordUserId: DISCORD.id, roles: [] } : undefined),
      },
      source: {
        async download(photo: DiscordPhoto) {
          downloads.push(photo);
          if (discord.fails) throw new Error('Discord en panne.');
          await discord.during();
          return new Uint8Array([1]);
        },
      },
      files: {
        newName: () => `${crypto.randomUUID()}.webp`,
        put(file: string) {
          if (storage.fails) return Promise.reject(new Error('Stockage en panne.'));
          stored.add(file);
          return Promise.resolve();
        },
        remove(files: readonly string[]) {
          if (storage.fails) return Promise.reject(new Error('Stockage en panne.'));
          for (const file of files) stored.delete(file);
          return Promise.resolve();
        },
      },
      reportError: (context: string) => {
        errors.push(context);
      },
    };
    const admin = { userId: adminId, organizationId };
    const member = { userId: memberId, organizationId };
    const link = (playerId: string, discordUserId: string | null) =>
      linkDiscordAccountAndPurge(services, admin, { playerId, discordUserId });
    if (linked) {
      await executeCommand(h.services, admin, linkDiscordAccount, {
        playerId: ZEPHYR_ID,
        discordUserId: DISCORD.id,
      });
    }
    return {
      h,
      services,
      organizationId,
      memberId,
      admin,
      member,
      outsider: { userId: otherAdminId, organizationId },
      stored,
      downloads,
      errors,
      discord,
      storage,
      time,
      link,
      signIn: () =>
        syncDiscordRoleAndPhoto(services, memberId, { organizationId, providerToken: 'jeton' }),
      show: () => changeMyPhoto(services, member, { shown: true }),
      withdraw: () => changeMyPhoto(services, member, { shown: false }),
      shown: () => h.shownPhotos(organizationId),
    };
  }

  describe(`la photo Discord : ${name}`, () => {
    let site: Awaited<ReturnType<typeof start>>;
    beforeEach(async () => {
      site = await start();
    });

    it('apparaît à la connexion', async () => {
      expect(await site.signIn()).toEqual({ role: 'member' });

      const file = (await site.shown()).get(ZEPHYR_ID);
      expect(file).toBeDefined();
      expect([...site.stored]).toEqual([file]);
      expect(site.downloads).toEqual([{ discordUserId: DISCORD.id, avatarHash: HASH }]);
    });

    it('ne se recopie pas tant qu’elle n’a pas changé', async () => {
      await site.signIn();
      const before = await site.shown();

      await site.signIn();

      expect(site.downloads).toHaveLength(1);
      expect(await site.shown()).toEqual(before);
    });

    it('garde son image quand le ménage des copies abandonnées passe', async () => {
      await site.signIn();
      site.time.now = new Date(site.time.now.getTime() + 60 * 60_000);

      await site.signIn();

      expect([...site.stored]).toEqual([(await site.shown()).get(ZEPHYR_ID)]);
      expect(site.errors).toEqual([]);
    });

    it('se met à jour à la connexion suivante, et l’ancienne image est supprimée', async () => {
      await site.signIn();
      const before = (await site.shown()).get(ZEPHYR_ID);
      await site.h.setDiscordAvatar(site.memberId, avatarUrl(NEW_HASH));

      await site.signIn();

      const after = (await site.shown()).get(ZEPHYR_ID);
      expect(after).not.toBe(before);
      expect([...site.stored]).toEqual([after]);
    });

    it('disparaît quand le compte n’a plus de photo chez Discord', async () => {
      await site.signIn();
      await site.h.setDiscordAvatar(
        site.memberId,
        'https://cdn.discordapp.com/embed/avatars/1.png',
      );

      await site.signIn();

      expect((await site.shown()).size).toBe(0);
      expect(site.stored.size).toBe(0);
    });

    it('n’est pas copiée pour un compte sans carte', async () => {
      const visitor = await start({ linked: false });

      await visitor.signIn();

      expect(visitor.downloads).toEqual([]);
      expect(visitor.stored.size).toBe(0);
    });

    it('n’est pas copiée pour qui n’est pas sur le serveur Discord', async () => {
      site.discord.member = false;

      expect(await site.signIn()).toEqual({ role: null });

      expect(site.downloads).toEqual([]);
    });

    it.each(['discord', 'storage'] as const)(
      'n’empêche pas la connexion si une panne la bloque (%s), et garde l’ancienne',
      async (broken) => {
        await site.signIn();
        const before = await site.shown();
        await site.h.setDiscordAvatar(site.memberId, avatarUrl(NEW_HASH));
        site[broken].fails = true;

        expect(await site.signIn()).toEqual({ role: 'member' });

        expect(await site.shown()).toEqual(before);
        expect(site.errors).toEqual(['refreshPhoto']);
      },
    );

    it('retirée, disparaît du site et du stockage, et ne revient pas à la connexion', async () => {
      await site.signIn();

      expect(await site.withdraw()).toEqual({ photo: 'removed' });
      await site.signIn();

      expect((await site.shown()).size).toBe(0);
      expect(site.stored.size).toBe(0);
      expect(site.downloads).toHaveLength(1);
    });

    it('retirée pendant une panne du stockage, quitte le site, et son image part à la connexion suivante', async () => {
      await site.signIn();
      site.storage.fails = true;

      await site.withdraw();

      expect((await site.shown()).size).toBe(0);
      expect(site.stored.size).toBe(1);
      expect(site.errors).toEqual(['purgePhotos']);
      site.storage.fails = false;
      await site.signIn();
      expect(site.stored.size).toBe(0);
    });

    it('retirée pendant sa copie, ne réapparaît pas', async () => {
      site.discord.during = () => site.withdraw();

      await site.signIn();

      expect((await site.shown()).size).toBe(0);
      expect(site.stored.size).toBe(0);
    });

    it('changée pendant sa copie, reste celle de la connexion la plus récente', async () => {
      site.discord.during = async () => {
        site.discord.during = () => Promise.resolve();
        await site.h.setDiscordAvatar(site.memberId, avatarUrl(NEW_HASH));
        await site.signIn();
      };

      await site.signIn();

      const recent = (await site.shown()).get(ZEPHYR_ID);
      expect([...site.stored]).toEqual([recent]);
      await site.signIn();
      expect(site.downloads.map(({ avatarHash }) => avatarHash)).toEqual([HASH, NEW_HASH]);
    });

    it('revient quand le joueur la remet, sans se reconnecter', async () => {
      await site.signIn();
      await site.withdraw();

      expect(await site.show()).toEqual({ photo: 'shown' });

      const file = (await site.shown()).get(ZEPHYR_ID);
      expect([...site.stored]).toEqual([file]);
    });

    it('dit que Discord ne répond pas, à qui veut la remettre', async () => {
      site.discord.fails = true;

      expect(await site.show()).toEqual({ photo: 'unavailable' });
    });

    it('dit qu’il n’y en a pas chez Discord, à qui veut la remettre', async () => {
      await site.h.setDiscordAvatar(site.memberId, '');
      expect(await site.show()).toEqual({ photo: 'none' });
    });

    it('suit le joueur quand son profil est fusionné dans un autre', async () => {
      await site.signIn();
      const file = (await site.shown()).get(ZEPHYR_ID);

      await executeCommand(site.services, site.admin, mergePlayers, {
        absorbedId: ZEPHYR_ID,
        keptId: BRISE_ID,
      });

      expect([...(await site.shown())]).toEqual([[BRISE_ID, file]]);
    });

    it('est supprimée quand un admin délie la carte', async () => {
      await site.signIn();

      await site.link(ZEPHYR_ID, null);

      expect((await site.shown()).size).toBe(0);
      expect(site.stored.size).toBe(0);
    });

    it('n’est jamais celle de l’ancien compte quand la carte est liée à un autre', async () => {
      await site.signIn();

      await site.link(ZEPHYR_ID, OTHER_DISCORD.id);

      expect((await site.shown()).size).toBe(0);
      expect(site.stored.size).toBe(0);
    });

    it('réapparaît sur la bonne carte quand le compte est lié à un autre joueur', async () => {
      await site.signIn();
      await site.link(ZEPHYR_ID, null);
      await site.link(SIROCCO_ID, DISCORD.id);

      await site.signIn();

      expect([...(await site.shown()).keys()]).toEqual([SIROCCO_ID]);
    });

    it('retirée, le reste quand le compte change de carte', async () => {
      await site.signIn();
      await site.withdraw();
      await site.link(ZEPHYR_ID, null);
      await site.link(SIROCCO_ID, DISCORD.id);

      await site.signIn();

      expect((await site.shown()).size).toBe(0);
    });

    it('écrit le choix du joueur au journal, sans son compte Discord ni l’image', async () => {
      await site.withdraw();

      const entry = (await site.h.commandLog(site.organizationId)).find(
        ({ command }) => command === 'changePhoto',
      );
      expect(entry).toMatchObject({
        actorUserId: site.memberId,
        input: { shown: false },
        outcome: { playerId: ZEPHYR_ID },
      });
    });

    it('ne se change pas sans être membre', async () => {
      await expect(
        changeMyPhoto(site.services, site.outsider, { shown: false }),
      ).rejects.toMatchObject({ reason: 'forbidden' });
    });

    it('ne se change pas sans carte', async () => {
      const visitor = await start({ linked: false });
      await expect(visitor.withdraw()).rejects.toMatchObject({ reason: 'not_found' });
    });
  });
}
