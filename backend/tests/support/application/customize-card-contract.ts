import { describe, expect, it } from 'vitest';
import {
  createEdition,
  executeCommand,
  linkDiscordAccount,
  mergePlayers,
  type CustomizeCardInput,
  customizeCard,
} from '#application/index.ts';
import type { CommandHarness, StoredCustomization } from './command-harness.ts';
import { BRISE_ID, LEAGUE_ID, OFF_SEASON_ID, SEASON_ID, SIROCCO_ID, ZEPHYR_ID } from './fixture.ts';

const DISCORD = { id: '900000000000000021', name: 'zephyr.essai' };
const SILVER = { rating: 70, impact: 60, consistency: 60, clutch: 60 };
const ELITE = { rating: 90, impact: 60, consistency: 60, clutch: 60 };
const BRONZE = { rating: 69, impact: 60, consistency: 60, clutch: 60 };

/** Une personnalisation telle que la v1 l'a laissée. */
const FROM_V1: StoredCustomization = {
  title: 'overlord',
  background: 'default',
  selectedBadges: ['mvp', 'veteran'],
  riotAccounts: [{ riotId: 'Zephyr#EUW', main: true }],
};

/**
 * Personnaliser sa carte (cas d'usage J2, ADR 0055), contre chaque
 * implémentation des ports. Dans le jeu d'essai, Zéphyr a gagné un match : il a
 * débloqué « rookie », et pas « regular », qui demande dix matchs.
 */
export function describeCustomizeCardContract(name: string, harness: () => CommandHarness): void {
  /** Un simple membre, dont le compte Discord est lié à la carte de ce joueur. */
  async function start(playerId: string | null = ZEPHYR_ID) {
    const h = harness();
    const { organizationId, adminId, memberId, otherAdminId } = await h.seed();
    await h.connectDiscord(memberId, DISCORD);
    const admin = { userId: adminId, organizationId };
    if (playerId !== null) {
      await executeCommand(h.services, admin, linkDiscordAccount, {
        playerId,
        discordUserId: DISCORD.id,
      });
    }
    const member = { userId: memberId, organizationId };
    return {
      h,
      organizationId,
      admin,
      member,
      outsider: { userId: otherAdminId, organizationId },
      rate: (rating: typeof SILVER | null) =>
        h.setSeasonRating(organizationId, SEASON_ID, ZEPHYR_ID, rating),
      /** Une LAN externe où Zéphyr est inscrit ; la créer recalcule tous les badges. */
      addEdition: (date: string) =>
        executeCommand(h.services, admin, createEdition, {
          name: 'LAN du Ponant',
          type: 'external_lan',
          date,
          startTime: null,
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
          participantIds: [ZEPHYR_ID],
        }),
      customize: (input: CustomizeCardInput) =>
        executeCommand(h.services, member, customizeCard, input),
      stored: (id = ZEPHYR_ID) => h.customization(organizationId, id),
    };
  }

  describe(`personnaliser sa carte : ${name}`, () => {
    it('un membre choisit son titre, son fond et ses comptes Riot, sur sa carte et nulle part ailleurs', async () => {
      const { customize, rate, stored } = await start();
      await rate(ELITE);
      const riotAccounts = [
        { riotId: 'Zéphyr#EUW', main: true },
        { riotId: 'Bourrasque#1234', main: false },
      ];

      const outcome = await customize({ title: 'rookie', background: 'void', riotAccounts });

      expect(outcome).toEqual({ playerId: ZEPHYR_ID });
      expect(await stored()).toEqual({
        title: 'rookie',
        background: 'void',
        selectedBadges: [],
        riotAccounts,
      });
      expect(await stored(SIROCCO_ID)).toBeUndefined();
    });

    it('ne change que ce qui est envoyé : le reste de la v1 reste', async () => {
      const { h, organizationId, customize, rate, stored } = await start();
      await h.setCustomization(organizationId, ZEPHYR_ID, FROM_V1);
      await rate(SILVER);

      await customize({ riotAccounts: [] });
      expect(await stored()).toEqual({ ...FROM_V1, riotAccounts: [] });

      await customize({ title: 'rookie' });
      expect(await stored()).toEqual({ ...FROM_V1, title: 'rookie', riotAccounts: [] });
    });

    it.each([
      ['un titre sous Argent', BRONZE, { title: 'rookie' }],
      ['un titre sans note de saison', null, { title: 'rookie' }],
      ['un titre permis par le palier mais pas débloqué', ELITE, { title: 'regular' }],
      ['un fond sous Élite', SILVER, { background: 'void' }],
      [
        'un fond sous Élite, envoyé avec un titre permis',
        SILVER,
        { title: 'rookie', background: 'void' },
      ],
    ] as const)('refuse %s, et n’écrit rien', async (_case, rating, input) => {
      const { customize, rate, stored } = await start();
      await rate(rating);

      await expect(customize(input)).rejects.toMatchObject({ reason: 'option_locked' });
      expect(await stored()).toBeUndefined();
    });

    it('un membre choisit trois badges parmi les siens, puis revient aux plus rares', async () => {
      const { h, organizationId, addEdition, customize, stored } = await start();
      await h.addPublishedMatch(organizationId, OFF_SEASON_ID, ZEPHYR_ID);
      await addEdition('2026-11-20');

      await customize({ badges: ['lan', 'winner', 'attendee'] });
      expect(await stored()).toMatchObject({ selectedBadges: ['lan', 'winner', 'attendee'] });

      await customize({ badges: [] });
      expect(await stored()).toMatchObject({ selectedBadges: [] });
    });

    it('choisir des badges ne demande aucun palier et ne touche pas au reste', async () => {
      const { h, organizationId, customize, rate, stored } = await start();
      await h.setCustomization(organizationId, ZEPHYR_ID, FROM_V1);
      await rate(null);

      await customize({ badges: ['attendee'] });

      expect(await stored()).toEqual({ ...FROM_V1, selectedBadges: ['attendee'] });
    });

    it.each<[string, CustomizeCardInput]>([
      ['un badge que le joueur n’a pas', { badges: ['attendee', 'champion'] }],
      ['deux fois le même badge', { badges: ['attendee', 'attendee'] }],
    ])('refuse %s, et n’écrit rien', async (_case, input) => {
      const { customize, stored } = await start();

      await expect(customize(input)).rejects.toMatchObject({ reason: 'option_locked' });
      expect(await stored()).toBeUndefined();
    });

    it('refuse un badge que seule une édition à venir donnera', async () => {
      const { addEdition, customize } = await start();
      await addEdition('2026-11-27');

      await expect(customize({ badges: ['lan'] })).rejects.toMatchObject({
        reason: 'option_locked',
      });
    });

    it('un match en brouillon ne débloque pas de titre', async () => {
      const { h, organizationId, customize, rate } = await start(BRISE_ID);
      await h.addDraftMatch(organizationId, LEAGUE_ID);
      await rate(ELITE);
      await h.setSeasonRating(organizationId, SEASON_ID, BRISE_ID, ELITE);

      await expect(customize({ title: 'rookie' })).rejects.toMatchObject({
        reason: 'option_locked',
      });
    });

    it('compte tous les matchs publiés, même hors saison', async () => {
      const { h, organizationId, customize, rate, stored } = await start();
      await rate(SILVER);
      // « phantom » demande 4 kills par match : 3 dans la ligue, puis 5 hors saison.
      await expect(customize({ title: 'phantom' })).rejects.toMatchObject({
        reason: 'option_locked',
      });

      await h.addPublishedMatch(organizationId, OFF_SEASON_ID, ZEPHYR_ID);
      await customize({ title: 'phantom' });

      expect(await stored()).toMatchObject({ title: 'phantom' });
    });

    it('un MVP de soirée débloque un titre', async () => {
      const { customize, rate, stored } = await start();
      await rate(SILVER);

      await customize({ title: 'risingstar' });

      expect(await stored()).toMatchObject({ title: 'risingstar' });
    });

    it('une sous-note de la saison active débloque un titre', async () => {
      const { customize, rate, stored } = await start();
      await rate({ ...SILVER, clutch: 88 });

      await customize({ title: 'closer' });

      expect(await stored()).toMatchObject({ title: 'closer' });
    });

    it('un joueur redescendu garde ses choix', async () => {
      const { customize, rate, stored } = await start();
      await rate(ELITE);
      await customize({ title: 'rookie', background: 'desert' });

      await rate(BRONZE);
      await customize({ riotAccounts: [{ riotId: 'Zéphyr#EUW', main: false }] });

      expect(await stored()).toMatchObject({ title: 'rookie', background: 'desert' });
    });

    it('un joueur redescendu peut toujours retirer ses choix', async () => {
      const { customize, rate, stored } = await start();
      await rate(ELITE);
      await customize({ title: 'rookie', background: 'desert' });

      await rate(BRONZE);
      await customize({ title: null, background: null });
      expect(await stored()).toMatchObject({ title: null, background: null });
    });

    it.each([
      ['mal formé', [{ riotId: 'Zéphyr', main: true }]],
      [
        'en double',
        [
          { riotId: 'Zéphyr#EUW', main: true },
          { riotId: 'zéphyr#euw', main: false },
        ],
      ],
      [
        'principal deux fois',
        [
          { riotId: 'Zéphyr#EUW', main: true },
          { riotId: 'Brise#EUW', main: true },
        ],
      ],
      [
        'de trop',
        Array.from({ length: 11 }, (_, i) => ({ riotId: `Zéphyr${String(i)}#EUW`, main: false })),
      ],
    ])('refuse un compte Riot %s', async (_case, riotAccounts) => {
      const { customize, stored } = await start();

      await expect(customize({ riotAccounts })).rejects.toMatchObject({ reason: 'conflict' });
      expect(await stored()).toBeUndefined();
    });

    it('journalise les choix, mais seulement le nombre de comptes Riot : ils sont privés', async () => {
      const { h, organizationId, customize, rate } = await start();
      await rate(SILVER);

      await customize({ title: 'rookie', riotAccounts: [{ riotId: 'Secret#EUW', main: false }] });

      const log = (await h.commandLog(organizationId)).filter((l) => l.command === 'customizeCard');
      expect(log).toMatchObject([
        { input: { title: 'rookie', riotAccounts: 1 }, outcome: { playerId: ZEPHYR_ID } },
      ]);
      expect(JSON.stringify(log)).not.toContain('Secret');
    });

    it('refuse un compte sans carte, et un compte qui n’est pas membre', async () => {
      const { h, outsider, customize } = await start(null);
      await expect(customize({ title: null })).rejects.toMatchObject({ reason: 'not_found' });

      await h.connectDiscord(outsider.userId, { id: '900000000000000022', name: 'ailleurs' });
      await expect(
        executeCommand(h.services, outsider, customizeCard, { title: null }),
      ).rejects.toMatchObject({ reason: 'forbidden' });
    });

    it('refuse un membre connecté sans compte Discord', async () => {
      const { h, admin } = await start();

      await expect(
        executeCommand(h.services, admin, customizeCard, { title: null }),
      ).rejects.toMatchObject({ reason: 'forbidden' });
    });

    it('après une fusion, le compte personnalise le profil conservé', async () => {
      const { h, admin, customize, stored } = await start(BRISE_ID);
      await executeCommand(h.services, admin, mergePlayers, {
        keptId: ZEPHYR_ID,
        absorbedId: BRISE_ID,
      });

      await customize({ riotAccounts: [{ riotId: 'Zéphyr#EUW', main: true }] });

      expect(await stored()).toMatchObject({ riotAccounts: [{ riotId: 'Zéphyr#EUW' }] });
      expect(await stored(BRISE_ID)).toBeUndefined();
    });

    it('un profil fusionné n’est plus une carte', async () => {
      const { h, organizationId, customize } = await start(BRISE_ID);
      await h.markMerged(organizationId, BRISE_ID, ZEPHYR_ID);

      await expect(customize({ title: null })).rejects.toMatchObject({ reason: 'not_found' });
    });
  });
}
