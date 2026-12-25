import { describe, expect, it } from 'vitest';
import {
  executeCommand,
  followChannel,
  reorderFollowedChannels,
  unfollowChannel,
  type Actor,
  type ChannelDirectory,
} from '#application/index.ts';
import type { CommandHarness } from './command-harness.ts';

/** Un faux Twitch qui connaît toutes les chaînes, sauf « personne », et note ce qu'on lui demande. */
function fakeTwitch() {
  const asked: string[] = [];
  const twitch: ChannelDirectory = {
    exists(login) {
      asked.push(login);
      return Promise.resolve(login !== 'personne');
    },
  };
  return { twitch, asked };
}

/**
 * Les chaînes Twitch suivies (ticket #89, ADR 0059), contre chaque implémentation des
 * ports : une liste ordonnée, tenue par les admins.
 */
export function describeFollowedChannelsContract(
  name: string,
  harness: () => CommandHarness,
): void {
  describe(`les chaînes suivies : ${name}`, () => {
    const setup = async () => {
      const h = harness();
      const seeded = await h.seed();
      const { organizationId, adminId } = seeded;
      const admin: Actor = { userId: adminId, organizationId };
      const { twitch, asked } = fakeTwitch();
      return {
        ...h,
        ...seeded,
        asked,
        /** La liste telle qu'écrite, dans l'ordre. */
        followed: (id = organizationId) =>
          h.services.unitOfWork.run(id, ({ followedChannels }) => followedChannels.list(id)),
        follow: (channel: string, actor = admin, directory = twitch) =>
          executeCommand(h.services, actor, followChannel(directory), { channel }),
        unfollow: (login: string, actor = admin) =>
          executeCommand(h.services, actor, unfollowChannel, { login }),
        reorder: (before: readonly string[], after: readonly string[], actor = admin) =>
          executeCommand(h.services, actor, reorderFollowedChannels, { before, after }),
      };
    };

    it('une organisation ne suit aucune chaîne au départ', async () => {
      const { followed } = await setup();

      expect(await followed()).toEqual([]);
    });

    it('un admin suit des chaînes, par leur nom ou leur adresse : chacune va en fin de liste', async () => {
      const { follow, followed } = await setup();

      expect(await follow('Arrakis_Esport')).toEqual({ login: 'arrakis_esport' });
      await follow('https://www.twitch.tv/brise_tv');

      expect(await followed()).toEqual(['arrakis_esport', 'brise_tv']);
    });

    it('chaque changement est écrit au journal', async () => {
      const { follow, reorder, unfollow, commandLog, organizationId } = await setup();
      await follow('un');
      await follow('deux');
      await reorder(['un', 'deux'], ['deux', 'un']);
      await unfollow('un');

      // L'horloge des tests est arrêtée : les lignes ont la même heure, dans un ordre quelconque.
      const log = await commandLog(organizationId);
      expect(log.map((entry) => entry.command).sort()).toEqual([
        'followChannel',
        'followChannel',
        'reorderFollowedChannels',
        'unfollowChannel',
      ]);
    });

    it('un texte qui n’est pas une chaîne est refusé, sans déranger Twitch', async () => {
      const { follow, followed, asked } = await setup();

      await expect(follow('ma chaîne')).rejects.toMatchObject({ reason: 'conflict' });
      expect(await followed()).toEqual([]);
      expect(asked).toEqual([]);
    });

    it('une chaîne inconnue de Twitch est refusée avec un message, et rien n’est écrit', async () => {
      const { follow, followed, commandLog, organizationId } = await setup();

      await expect(follow('personne')).rejects.toMatchObject({
        reason: 'not_found',
        message: 'Twitch ne connaît pas la chaîne « personne ».',
      });
      expect(await followed()).toEqual([]);
      expect(await commandLog(organizationId)).toEqual([]);
    });

    it('si Twitch ne répond pas, la chaîne n’est pas suivie, et rien n’est écrit', async () => {
      const { follow, followed, commandLog, organizationId } = await setup();
      const down: ChannelDirectory = { exists: () => Promise.reject(new Error('panne')) };

      await expect(follow('arrakis_esport', undefined, down)).rejects.toThrow('panne');
      expect(await followed()).toEqual([]);
      expect(await commandLog(organizationId)).toEqual([]);
    });

    it('une chaîne ne se suit pas deux fois, même écrite en majuscules', async () => {
      const { follow, followed } = await setup();
      await follow('arrakis_esport');

      await expect(follow('ARRAKIS_ESPORT')).rejects.toMatchObject({ reason: 'already_done' });
      expect(await followed()).toEqual(['arrakis_esport']);
    });

    it('un admin ne suit plus une chaîne : les autres gardent leur ordre', async () => {
      const { follow, unfollow, followed } = await setup();
      for (const login of ['un', 'deux', 'trois']) await follow(login);

      await unfollow('deux');

      expect(await followed()).toEqual(['un', 'trois']);
      await follow('quatre');
      expect(await followed()).toEqual(['un', 'trois', 'quatre']);
    });

    it('une chaîne déjà retirée par un autre admin : la liste a changé, il faut la relire', async () => {
      const { follow, unfollow } = await setup();
      await follow('arrakis_esport');
      await unfollow('arrakis_esport');

      await expect(unfollow('arrakis_esport')).rejects.toMatchObject({ reason: 'stale_version' });
    });

    it('un admin change l’ordre des chaînes', async () => {
      const { follow, reorder, followed } = await setup();
      for (const login of ['un', 'deux', 'trois']) await follow(login);

      await reorder(['un', 'deux', 'trois'], ['trois', 'un', 'deux']);

      expect(await followed()).toEqual(['trois', 'un', 'deux']);
    });

    it('l’ordre change d’après la liste que l’admin a sous les yeux : périmée, elle est refusée', async () => {
      const { follow, reorder, followed } = await setup();
      for (const login of ['un', 'deux', 'trois']) await follow(login);
      await reorder(['un', 'deux', 'trois'], ['deux', 'un', 'trois']);

      await expect(reorder(['un', 'deux', 'trois'], ['un', 'trois', 'deux'])).rejects.toMatchObject(
        { reason: 'stale_version' },
      );
      expect(await followed()).toEqual(['deux', 'un', 'trois']);
    });

    it.each([
      ['une chaîne manque', ['deux']],
      ['une chaîne est en trop', ['deux', 'un', 'trois']],
      ['une chaîne est en double', ['deux', 'deux']],
      ['une chaîne en remplace une autre', ['deux', 'trois']],
    ])('un ordre où %s est refusé', async (_case, after) => {
      const { follow, reorder, followed } = await setup();
      for (const login of ['un', 'deux']) await follow(login);

      await expect(reorder(['un', 'deux'], after)).rejects.toMatchObject({ reason: 'conflict' });
      expect(await followed()).toEqual(['un', 'deux']);
    });

    it('un simple membre ne change rien, et Twitch n’est pas interrogé pour lui', async () => {
      const { follow, unfollow, reorder, followed, asked, organizationId, memberId } =
        await setup();
      for (const login of ['un', 'deux']) await follow(login);
      const member: Actor = { userId: memberId, organizationId };

      for (const attempt of [
        () => follow('trois', member),
        () => unfollow('un', member),
        () => reorder(['un', 'deux'], ['deux', 'un'], member),
      ]) {
        await expect(attempt()).rejects.toMatchObject({ reason: 'forbidden' });
      }
      expect(await followed()).toEqual(['un', 'deux']);
      expect(asked).toEqual(['un', 'deux']);
    });

    it('chaque organisation a ses chaînes', async () => {
      const { follow, followed, otherOrganizationId, otherAdminId } = await setup();
      const other: Actor = { userId: otherAdminId, organizationId: otherOrganizationId };
      await follow('arrakis_esport');

      await follow('arrakis_esport', other);
      await follow('brise_tv', other);

      expect(await followed()).toEqual(['arrakis_esport']);
      expect(await followed(otherOrganizationId)).toEqual(['arrakis_esport', 'brise_tv']);
    });

    it('ne relance pas le recalcul : aucune note n’en dépend', async () => {
      const { follow, unfollow, reorder, hasProjections, organizationId } = await setup();

      await follow('un');
      await follow('deux');
      await reorder(['un', 'deux'], ['deux', 'un']);
      await unfollow('un');

      expect(await hasProjections(organizationId)).toBe(false);
    });
  });
}
