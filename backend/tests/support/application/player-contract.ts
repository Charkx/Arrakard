import { describe, expect, it } from 'vitest';
import {
  closeEdition,
  closeSeason,
  createEdition,
  executeCommand,
  importEdition,
  linkDiscordAccount,
  mergePlayers,
  renamePlayer,
  transferPlayer,
  createTeam,
} from '#application/index.ts';
import type { CommandHarness } from './command-harness.ts';
import {
  BRISE_ID,
  LEAGUE_ID,
  MATCH_ID,
  OFF_SEASON_ID,
  SEASON_ID,
  SIROCCO_ID,
  ZEPHYR_ID,
} from './fixture.ts';
import { sheetMatch } from './sheet-rows.ts';

const DISCORD = '123456789012345678';
const OTHER_DISCORD = '876543210987654321';

/**
 * Fusionner deux profils, lier une carte à Discord, renommer un joueur (cas
 * d'usage A5, A6 et A16, ADR 0034 et 0004), contre chaque implémentation des ports. Brise n'a joué aucun
 * match du jeu d'essai : c'est le double possible de Zéphyr. Zéphyr et
 * Sirocco ont joué le même match : ce sont deux joueurs.
 */
export function describePlayerContract(name: string, harness: () => CommandHarness): void {
  describe(`fusionner des profils, lier une carte à Discord : ${name}`, () => {
    it('la fusion déplace les performances et laisse un renvoi depuis l’ancien profil', async () => {
      const { services, seed, addPublishedMatch, profile, performanceMatchIds } = harness();
      const { organizationId, adminId } = await seed();
      const published = await addPublishedMatch(organizationId, LEAGUE_ID, BRISE_ID);

      const outcome = await executeCommand(
        services,
        { userId: adminId, organizationId },
        mergePlayers,
        { absorbedId: BRISE_ID, keptId: ZEPHYR_ID },
      );

      expect(outcome).toEqual({ absorbedId: BRISE_ID, keptId: ZEPHYR_ID, movedPerformances: 1 });
      expect(await performanceMatchIds(organizationId, BRISE_ID)).toEqual([]);
      expect(await performanceMatchIds(organizationId, ZEPHYR_ID)).toEqual(
        [MATCH_ID, published].sort(),
      );
      expect(await profile(organizationId, BRISE_ID)).toEqual({
        nickname: 'Brise',
        mergedInto: ZEPHYR_ID,
        discordUserId: null,
        aliases: [],
      });
      expect((await profile(organizationId, ZEPHYR_ID))?.aliases).toEqual(['brise']);
    });

    it('les participations de l’absorbé passent au conservé, sans doublon', async () => {
      const { services, seed, editionRecord } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      const lan = {
        name: 'Gamers Assembly',
        type: 'external_lan',
        date: '2026-11-28',
        seasonId: null,
        prestige: 'normal',
        location: null,
        url: null,
        subtitle: null,
        description: null,
        bannerPattern: null,
        streamed: false,
        capacity: null,
        arrakisWon: null,
      } as const;
      const both = await executeCommand(services, actor, createEdition, {
        ...lan,
        participantIds: [BRISE_ID, ZEPHYR_ID],
      });
      const alone = await executeCommand(services, actor, createEdition, {
        ...lan,
        name: 'DreamHack',
        participantIds: [BRISE_ID],
      });

      await executeCommand(services, actor, mergePlayers, {
        absorbedId: BRISE_ID,
        keptId: ZEPHYR_ID,
      });

      expect((await editionRecord(organizationId, both.editionId))?.participantIds).toEqual([
        ZEPHYR_ID,
      ]);
      expect((await editionRecord(organizationId, alone.editionId))?.participantIds).toEqual([
        ZEPHYR_ID,
      ]);
    });

    it('les notes sont recalculées après une fusion', async () => {
      const { services, seed, addPublishedMatch, seasonRatings } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await addPublishedMatch(organizationId, LEAGUE_ID, BRISE_ID);
      // Une première commande recalcule : Brise a sa note.
      await executeCommand(services, actor, closeEdition, { editionId: OFF_SEASON_ID, version: 1 });
      const before = await seasonRatings(organizationId, SEASON_ID);
      expect(before.has(BRISE_ID)).toBe(true);

      await executeCommand(services, actor, mergePlayers, {
        absorbedId: BRISE_ID,
        keptId: ZEPHYR_ID,
      });

      const after = await seasonRatings(organizationId, SEASON_ID);
      expect(after.has(BRISE_ID)).toBe(false);
      expect(after.get(ZEPHYR_ID)).not.toBe(before.get(ZEPHYR_ID));
    });

    it('une fusion corrige aussi une saison clôturée : c’est une exception assumée', async () => {
      const { services, seed, addPublishedMatch, seasonRatings } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await addPublishedMatch(organizationId, LEAGUE_ID, BRISE_ID);
      await executeCommand(services, actor, closeSeason, { seasonId: SEASON_ID });

      await executeCommand(services, actor, mergePlayers, {
        absorbedId: BRISE_ID,
        keptId: ZEPHYR_ID,
      });

      expect((await seasonRatings(organizationId, SEASON_ID)).has(BRISE_ID)).toBe(false);
    });

    it('après une fusion, le conservé ne garde qu’une récompense, et l’absorbé aucune', async () => {
      const { services, seed, addPublishedMatch, seasonRewards } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      for (let game = 0; game < 5; game += 1) {
        await addPublishedMatch(organizationId, LEAGUE_ID, BRISE_ID);
      }
      await executeCommand(services, actor, closeEdition, { editionId: OFF_SEASON_ID, version: 1 });
      expect(await seasonRewards(organizationId, SEASON_ID)).toEqual([
        ['seasonChampion', BRISE_ID],
        ['mostEventMvps', ZEPHYR_ID],
      ]);

      await executeCommand(services, actor, mergePlayers, {
        absorbedId: BRISE_ID,
        keptId: ZEPHYR_ID,
      });

      expect(await seasonRewards(organizationId, SEASON_ID)).toEqual([
        ['seasonChampion', ZEPHYR_ID],
      ]);
    });

    it('un simple membre ne fusionne pas de profils', async () => {
      const { services, seed, profile } = harness();
      const { organizationId, memberId } = await seed();

      await expect(
        executeCommand(services, { userId: memberId, organizationId }, mergePlayers, {
          absorbedId: BRISE_ID,
          keptId: ZEPHYR_ID,
        }),
      ).rejects.toMatchObject({ reason: 'forbidden' });
      expect((await profile(organizationId, BRISE_ID))?.mergedInto).toBeNull();
    });

    it('deux profils qui ont joué le même match ne se fusionnent pas', async () => {
      const { services, seed, profile } = harness();
      const { organizationId, adminId } = await seed();

      await expect(
        executeCommand(services, { userId: adminId, organizationId }, mergePlayers, {
          absorbedId: SIROCCO_ID,
          keptId: ZEPHYR_ID,
        }),
      ).rejects.toMatchObject({ reason: 'conflict' });
      expect((await profile(organizationId, SIROCCO_ID))?.mergedInto).toBeNull();
    });

    it('un profil ne se fusionne pas avec lui-même, ni avec un profil déjà fusionné', async () => {
      const { services, seed } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };

      await expect(
        executeCommand(services, actor, mergePlayers, { absorbedId: BRISE_ID, keptId: BRISE_ID }),
      ).rejects.toMatchObject({ reason: 'conflict' });
      await executeCommand(services, actor, mergePlayers, {
        absorbedId: BRISE_ID,
        keptId: ZEPHYR_ID,
      });
      await expect(
        executeCommand(services, actor, mergePlayers, { absorbedId: SIROCCO_ID, keptId: BRISE_ID }),
      ).rejects.toMatchObject({ reason: 'not_found' });
    });

    it('les profils qui renvoyaient vers l’absorbé renvoient vers le conservé', async () => {
      const { services, seed, markMerged, profile } = harness();
      const { organizationId, adminId } = await seed();
      await markMerged(organizationId, SIROCCO_ID, BRISE_ID);

      await executeCommand(services, { userId: adminId, organizationId }, mergePlayers, {
        absorbedId: BRISE_ID,
        keptId: ZEPHYR_ID,
      });

      expect((await profile(organizationId, SIROCCO_ID))?.mergedInto).toBe(ZEPHYR_ID);
    });

    it('le compte Discord du profil absorbé suit ; deux comptes différents bloquent la fusion', async () => {
      const { services, seed, profile } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await executeCommand(services, actor, linkDiscordAccount, {
        playerId: BRISE_ID,
        discordUserId: DISCORD,
      });
      await executeCommand(services, actor, linkDiscordAccount, {
        playerId: ZEPHYR_ID,
        discordUserId: OTHER_DISCORD,
      });

      await expect(
        executeCommand(services, actor, mergePlayers, { absorbedId: BRISE_ID, keptId: ZEPHYR_ID }),
      ).rejects.toMatchObject({ reason: 'conflict' });
      await executeCommand(services, actor, linkDiscordAccount, {
        playerId: ZEPHYR_ID,
        discordUserId: null,
      });
      await executeCommand(services, actor, mergePlayers, {
        absorbedId: BRISE_ID,
        keptId: ZEPHYR_ID,
      });

      expect((await profile(organizationId, ZEPHYR_ID))?.discordUserId).toBe(DISCORD);
      expect((await profile(organizationId, BRISE_ID))?.discordUserId).toBeNull();
    });

    it('les passages de l’absorbé passent au conservé', async () => {
      const { services, seed, stints } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      const { teamId } = await executeCommand(services, actor, createTeam, {
        tag: 'ARK',
        name: 'Arrakis',
        divisions: [],
      });
      await executeCommand(services, actor, transferPlayer, {
        playerId: BRISE_ID,
        to: { teamId, status: 'sub' },
      });

      await executeCommand(services, actor, mergePlayers, {
        absorbedId: BRISE_ID,
        keptId: ZEPHYR_ID,
      });

      expect(await stints(organizationId, BRISE_ID)).toEqual([]);
      expect(await stints(organizationId, ZEPHYR_ID)).toEqual([
        { teamId, status: 'sub', joinedOn: '2026-11-22', leftOn: null },
      ]);
    });

    it('si le conservé est déjà dans une équipe, le passage en cours de l’absorbé se clôt', async () => {
      const { services, seed, stints } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      const ark = await executeCommand(services, actor, createTeam, {
        tag: 'ARK',
        name: 'Arrakis',
        divisions: [],
      });
      const vnt = await executeCommand(services, actor, createTeam, {
        tag: 'VNT',
        name: 'Vent du Sud',
        divisions: [],
      });
      await executeCommand(services, actor, transferPlayer, {
        playerId: BRISE_ID,
        to: { teamId: ark.teamId, status: 'sub' },
      });
      await executeCommand(services, actor, transferPlayer, {
        playerId: ZEPHYR_ID,
        to: { teamId: vnt.teamId, status: 'starter' },
      });

      await executeCommand(services, actor, mergePlayers, {
        absorbedId: BRISE_ID,
        keptId: ZEPHYR_ID,
      });

      expect(await stints(organizationId, ZEPHYR_ID)).toEqual([
        { teamId: ark.teamId, status: 'sub', joinedOn: '2026-11-22', leftOn: '2026-11-22' },
        { teamId: vnt.teamId, status: 'starter', joinedOn: '2026-11-22', leftOn: null },
      ]);
    });

    it('un admin lie une carte à un compte Discord, puis la délie', async () => {
      const { services, seed, profile } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };

      expect(
        await executeCommand(services, actor, linkDiscordAccount, {
          playerId: ZEPHYR_ID,
          discordUserId: DISCORD,
        }),
      ).toEqual({ playerId: ZEPHYR_ID, discordUserId: DISCORD });
      expect((await profile(organizationId, ZEPHYR_ID))?.discordUserId).toBe(DISCORD);

      await executeCommand(services, actor, linkDiscordAccount, {
        playerId: ZEPHYR_ID,
        discordUserId: null,
      });
      expect((await profile(organizationId, ZEPHYR_ID))?.discordUserId).toBeNull();
    });

    it('un compte Discord n’est lié qu’à une carte', async () => {
      const { services, seed, profile } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await executeCommand(services, actor, linkDiscordAccount, {
        playerId: ZEPHYR_ID,
        discordUserId: DISCORD,
      });

      await expect(
        executeCommand(services, actor, linkDiscordAccount, {
          playerId: SIROCCO_ID,
          discordUserId: DISCORD,
        }),
      ).rejects.toMatchObject({ reason: 'conflict' });
      expect((await profile(organizationId, SIROCCO_ID))?.discordUserId).toBeNull();
    });

    it('une carte déjà liée à ce compte ne se relie pas', async () => {
      const { services, seed } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      const input = { playerId: ZEPHYR_ID, discordUserId: DISCORD };
      await executeCommand(services, actor, linkDiscordAccount, input);

      await expect(
        executeCommand(services, actor, linkDiscordAccount, input),
      ).rejects.toMatchObject({ reason: 'already_done' });
    });

    it('un joueur d’une autre organisation est introuvable', async () => {
      const { services, seed } = harness();
      const { otherOrganizationId, otherAdminId } = await seed();

      await expect(
        executeCommand(
          services,
          { userId: otherAdminId, organizationId: otherOrganizationId },
          linkDiscordAccount,
          { playerId: ZEPHYR_ID, discordUserId: DISCORD },
        ),
      ).rejects.toMatchObject({ reason: 'not_found' });
    });
  });

  describe(`renommer un joueur : ${name}`, () => {
    const renameTo = (nickname: string, homonymAccepted = false) => ({
      playerId: ZEPHYR_ID,
      nickname,
      homonymAccepted,
    });

    it('le joueur porte son nouveau pseudo, et l’ancien devient un alias', async () => {
      const { services, seed, profile } = harness();
      const { organizationId, adminId } = await seed();

      const outcome = await executeCommand(
        services,
        { userId: adminId, organizationId },
        renamePlayer,
        renameTo(' Mistral '),
      );

      expect(outcome).toEqual({
        playerId: ZEPHYR_ID,
        previousNickname: 'Zéphyr',
        nickname: 'Mistral',
      });
      expect(await profile(organizationId, ZEPHYR_ID)).toMatchObject({
        nickname: 'Mistral',
        aliases: ['zephyr'],
      });
    });

    it('un import reconnaît le joueur sous son ancien pseudo comme sous le nouveau', async () => {
      const { services, seed, addPlayers, recordedMatch } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await addPlayers(organizationId, 10);
      await executeCommand(services, actor, renamePlayer, renameTo('Mistral'));

      const { matchIds, createdPlayerIds } = await executeCommand(services, actor, importEdition, {
        editionId: OFF_SEASON_ID,
        version: 1,
        rows: ['Zéphyr', 'Mistral'].flatMap((written, i) =>
          sheetMatch(i + 1, { names: (n) => (n === 1 ? written : `Joueur ${String(n)}`) }),
        ),
      });

      expect(createdPlayerIds).toEqual([]);
      for (const matchId of matchIds) {
        const match = await recordedMatch(organizationId, matchId);
        expect(match?.performances.map((p) => p.playerId)).toContain(ZEPHYR_ID);
      }
      expect(matchIds).toHaveLength(2);
    });

    it('ni les matchs ni les notes ne changent', async () => {
      const { services, seed, recordedMatch, performanceMatchIds, seasonRatings } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      // Une première commande recalcule : la saison a ses notes.
      await executeCommand(services, actor, closeEdition, { editionId: OFF_SEASON_ID, version: 1 });
      const read = async () => ({
        ratings: await seasonRatings(organizationId, SEASON_ID),
        match: await recordedMatch(organizationId, MATCH_ID),
        played: await performanceMatchIds(organizationId, ZEPHYR_ID),
      });
      const before = await read();
      expect(before.ratings.has(ZEPHYR_ID)).toBe(true);

      await executeCommand(services, actor, renamePlayer, renameTo('Mistral'));

      expect(await read()).toEqual(before);
    });

    it.each([
      ['vide', '  ', 'conflict', 'Le pseudo est vide ou illisible.'],
      ['de plus de 80 caractères', 'a'.repeat(81), 'conflict', 'Le pseudo dépasse 80 caractères.'],
      ['identique', 'Zéphyr', 'already_done', 'Le joueur porte déjà ce pseudo.'],
    ])('un pseudo %s est refusé, et le dit', async (_case, nickname, reason, message) => {
      const { services, seed, profile } = harness();
      const { organizationId, adminId } = await seed();

      await expect(
        executeCommand(
          services,
          { userId: adminId, organizationId },
          renamePlayer,
          renameTo(nickname),
        ),
      ).rejects.toMatchObject({ reason, message });
      expect(await profile(organizationId, ZEPHYR_ID)).toMatchObject({
        nickname: 'Zéphyr',
        aliases: [],
      });
    });

    it('le pseudo d’un autre joueur attend que l’admin accepte l’homonyme', async () => {
      const { services, seed, profile } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };

      await expect(
        executeCommand(services, actor, renamePlayer, renameTo('Brise')),
      ).rejects.toMatchObject({ reason: 'homonym' });
      expect((await profile(organizationId, ZEPHYR_ID))?.nickname).toBe('Zéphyr');
      await executeCommand(services, actor, renamePlayer, renameTo('Brise', true));

      expect((await profile(organizationId, ZEPHYR_ID))?.nickname).toBe('Brise');
      expect((await profile(organizationId, BRISE_ID))?.nickname).toBe('Brise');
    });

    it('un joueur revient à son ancien pseudo', async () => {
      const { services, seed, profile } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await executeCommand(services, actor, renamePlayer, renameTo('Mistral'));

      await executeCommand(services, actor, renamePlayer, renameTo('Zéphyr'));

      expect(await profile(organizationId, ZEPHYR_ID)).toMatchObject({
        nickname: 'Zéphyr',
        aliases: ['mistral', 'zephyr'],
      });
    });

    it('un profil fusionné ne se renomme pas', async () => {
      const { services, seed, markMerged, profile } = harness();
      const { organizationId, adminId } = await seed();
      await markMerged(organizationId, ZEPHYR_ID, BRISE_ID);

      await expect(
        executeCommand(
          services,
          { userId: adminId, organizationId },
          renamePlayer,
          renameTo('Mistral'),
        ),
      ).rejects.toMatchObject({ reason: 'not_found' });
      expect((await profile(organizationId, ZEPHYR_ID))?.nickname).toBe('Zéphyr');
    });

    it('un simple membre, ou l’admin d’une autre organisation, ne renomme pas un joueur', async () => {
      const { services, seed, profile } = harness();
      const { organizationId, memberId, otherOrganizationId, otherAdminId } = await seed();
      const member = { userId: memberId, organizationId };
      const other = { userId: otherAdminId, organizationId: otherOrganizationId };

      await expect(
        executeCommand(services, member, renamePlayer, renameTo('Mistral')),
      ).rejects.toMatchObject({ reason: 'forbidden' });
      await expect(
        executeCommand(services, other, renamePlayer, renameTo('Mistral')),
      ).rejects.toMatchObject({ reason: 'not_found' });
      expect((await profile(organizationId, ZEPHYR_ID))?.nickname).toBe('Zéphyr');
    });

    it('le renommage est écrit au journal, avec l’ancien pseudo et le nouveau', async () => {
      const { services, seed, commandLog } = harness();
      const { organizationId, adminId } = await seed();

      await executeCommand(
        services,
        { userId: adminId, organizationId },
        renamePlayer,
        renameTo('Mistral'),
      );

      expect(await commandLog(organizationId)).toMatchObject([
        {
          command: 'renamePlayer',
          actorUserId: adminId,
          outcome: { playerId: ZEPHYR_ID, previousNickname: 'Zéphyr', nickname: 'Mistral' },
        },
      ]);
    });
  });
}
