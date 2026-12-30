import { describe, expect, it } from 'vitest';
import {
  closeEdition,
  closeSeason,
  executeCommand,
  openSeason,
  planSeasonEnd,
  publishEdition,
  type Actor,
} from '#application/index.ts';
import type { CommandHarness } from './command-harness.ts';
import { BRISE_ID, LEAGUE_ID, OFF_SEASON_ID, SEASON_ID, ZEPHYR_ID } from './fixture.ts';

/**
 * Ouvrir et clôturer une saison (ADR 0014), contre chaque implémentation des
 * ports. Le jeu d'essai a une saison ouverte, `SEASON_ID`, dont `LEAGUE_ID`
 * est une édition. « Figée » veut dire qu'une saison clôturée ne reçoit plus
 * de match (docs/architecture/overview.md).
 */
export function describeSeasonContract(name: string, harness: () => CommandHarness): void {
  describe(`ouvrir et clôturer une saison : ${name}`, () => {
    it('un admin clôture la saison ouverte : elle est close, au jour de l’horloge à Paris', async () => {
      const { services, seed, season } = harness();
      const { organizationId, adminId } = await seed();

      const outcome = await executeCommand(
        services,
        { userId: adminId, organizationId },
        closeSeason,
        { seasonId: SEASON_ID },
      );

      expect(outcome).toEqual({ seasonId: SEASON_ID, endDate: '2026-11-22' });
      expect(await season(organizationId, SEASON_ID)).toEqual({
        status: 'closed',
        endDate: '2026-11-22',
        plannedEndDate: null,
      });
    });

    it('un simple membre ne clôture pas la saison', async () => {
      const { services, seed, season } = harness();
      const { organizationId, memberId } = await seed();

      await expect(
        executeCommand(services, { userId: memberId, organizationId }, closeSeason, {
          seasonId: SEASON_ID,
        }),
      ).rejects.toMatchObject({ reason: 'forbidden' });
      expect((await season(organizationId, SEASON_ID))?.status).toBe('open');
    });

    it('une saison déjà clôturée ne se clôture pas deux fois', async () => {
      const { services, seed } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await executeCommand(services, actor, closeSeason, { seasonId: SEASON_ID });

      await expect(
        executeCommand(services, actor, closeSeason, { seasonId: SEASON_ID }),
      ).rejects.toMatchObject({ reason: 'already_done' });
    });

    it('la saison d’une autre organisation est introuvable', async () => {
      const { services, seed, season } = harness();
      const { organizationId, otherOrganizationId, otherAdminId } = await seed();

      await expect(
        executeCommand(
          services,
          { userId: otherAdminId, organizationId: otherOrganizationId },
          closeSeason,
          { seasonId: SEASON_ID },
        ),
      ).rejects.toMatchObject({ reason: 'not_found' });
      expect((await season(organizationId, SEASON_ID))?.status).toBe('open');
    });

    it('on n’ouvre pas une saison tant qu’une autre est ouverte', async () => {
      const { services, seed, commandLog } = harness();
      const { organizationId, adminId } = await seed();

      await expect(
        executeCommand(services, { userId: adminId, organizationId }, openSeason, {
          name: 'Saison 4',
          year: 2027,
        }),
      ).rejects.toMatchObject({ reason: 'conflict' });
      expect(await commandLog(organizationId)).toEqual([]);
    });

    it('après la clôture, un admin ouvre la saison suivante : c’est la saison active', async () => {
      const { services, seed, season } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await executeCommand(services, actor, closeSeason, { seasonId: SEASON_ID });

      const { seasonId } = await executeCommand(services, actor, openSeason, {
        name: 'Saison 4',
        year: 2027,
      });

      expect(await season(organizationId, seasonId)).toEqual({
        status: 'open',
        endDate: null,
        plannedEndDate: null,
      });
    });

    it('un admin ouvre une saison avec sa fin prévue', async () => {
      const { services, seed, season } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await executeCommand(services, actor, closeSeason, { seasonId: SEASON_ID });

      const { seasonId } = await executeCommand(services, actor, openSeason, {
        name: 'Saison 4',
        year: 2027,
        plannedEndDate: '2027-01-04',
      });

      expect(await season(organizationId, seasonId)).toEqual({
        status: 'open',
        endDate: null,
        plannedEndDate: '2027-01-04',
      });
    });

    it('une fin prévue avant l’ouverture est refusée à l’ouverture, sans rien journaliser', async () => {
      const { services, seed, commandLog } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await executeCommand(services, actor, closeSeason, { seasonId: SEASON_ID });

      await expect(
        executeCommand(services, actor, openSeason, {
          name: 'Saison 4',
          year: 2027,
          plannedEndDate: '2026-11-21',
        }),
      ).rejects.toMatchObject({ reason: 'conflict' });
      expect((await commandLog(organizationId)).map((c) => c.command)).toEqual(['closeSeason']);
    });

    it('une fin prévue déplacée avant l’ouverture est refusée', async () => {
      const { services, seed, season } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await executeCommand(services, actor, closeSeason, { seasonId: SEASON_ID });
      const { seasonId } = await executeCommand(services, actor, openSeason, {
        name: 'Saison 4',
        year: 2027,
        plannedEndDate: null,
      });

      await expect(
        executeCommand(services, actor, planSeasonEnd, { seasonId, plannedEndDate: '2026-11-21' }),
      ).rejects.toMatchObject({ reason: 'conflict' });
      expect((await season(organizationId, seasonId))?.plannedEndDate).toBeNull();
    });

    it('un admin déplace la fin prévue, puis l’efface : chaque fois une commande journalisée', async () => {
      const { services, seed, season, commandLog } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };

      const outcome = await executeCommand(services, actor, planSeasonEnd, {
        seasonId: SEASON_ID,
        plannedEndDate: '2027-01-04',
      });
      expect(outcome).toEqual({ seasonId: SEASON_ID, plannedEndDate: '2027-01-04' });
      expect((await season(organizationId, SEASON_ID))?.plannedEndDate).toBe('2027-01-04');

      await executeCommand(services, actor, planSeasonEnd, {
        seasonId: SEASON_ID,
        plannedEndDate: null,
      });
      expect((await season(organizationId, SEASON_ID))?.plannedEndDate).toBeNull();
      expect((await commandLog(organizationId)).map((c) => c.command)).toEqual([
        'planSeasonEnd',
        'planSeasonEnd',
      ]);
    });

    it('une fin prévue passée ne clôt rien : la saison reste la saison active', async () => {
      const { services, seed, season } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };

      // L'horloge est au 2026-11-22. La saison d'essai n'a pas de date
      // d'ouverture connue : toute fin prévue y est acceptée.
      await executeCommand(services, actor, planSeasonEnd, {
        seasonId: SEASON_ID,
        plannedEndDate: '2026-06-30',
      });

      expect(await season(organizationId, SEASON_ID)).toEqual({
        status: 'open',
        endDate: null,
        plannedEndDate: '2026-06-30',
      });
      await expect(
        executeCommand(services, actor, openSeason, { name: 'Saison 4', year: 2027 }),
      ).rejects.toMatchObject({ reason: 'conflict' });
    });

    it('la fin prévue d’une saison clôturée ne se change plus', async () => {
      const { services, seed } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await executeCommand(services, actor, closeSeason, { seasonId: SEASON_ID });

      await expect(
        executeCommand(services, actor, planSeasonEnd, {
          seasonId: SEASON_ID,
          plannedEndDate: '2027-01-04',
        }),
      ).rejects.toMatchObject({ reason: 'season_closed' });
    });

    it('un simple membre ne prévoit pas la fin de saison', async () => {
      const { services, seed } = harness();
      const { organizationId, memberId } = await seed();

      await expect(
        executeCommand(services, { userId: memberId, organizationId }, planSeasonEnd, {
          seasonId: SEASON_ID,
          plannedEndDate: '2027-01-04',
        }),
      ).rejects.toMatchObject({ reason: 'forbidden' });
    });

    it('deux saisons ne portent pas le même nom', async () => {
      const { services, seed } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await executeCommand(services, actor, closeSeason, { seasonId: SEASON_ID });
      const { seasonId } = await executeCommand(services, actor, openSeason, {
        name: 'Saison 4',
        year: 2027,
      });
      await executeCommand(services, actor, closeSeason, { seasonId });

      await expect(
        executeCommand(services, actor, openSeason, { name: 'Saison 4', year: 2028 }),
      ).rejects.toMatchObject({ reason: 'conflict' });
    });

    it('les brouillons d’une édition d’une saison clôturée ne se publient pas : ses notes ne bougent plus', async () => {
      const { services, seed, addDraftMatch, seasonRatings, publishedMatchIds } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      const draftId = await addDraftMatch(organizationId, LEAGUE_ID);
      await executeCommand(services, actor, closeSeason, { seasonId: SEASON_ID });
      const frozen = await seasonRatings(organizationId, SEASON_ID);

      await expect(
        executeCommand(services, actor, publishEdition, { editionId: LEAGUE_ID, version: 1 }),
      ).rejects.toMatchObject({ reason: 'season_closed' });
      // Une autre commande recalcule tout : la saison clôturée garde ses notes.
      await executeCommand(services, actor, closeEdition, { editionId: OFF_SEASON_ID, version: 1 });

      expect(await publishedMatchIds(organizationId)).not.toContain(draftId);
      expect(await seasonRatings(organizationId, SEASON_ID)).toEqual(frozen);
    });

    it('une saison clôturée garde une récompense par personne, même après un autre recalcul', async () => {
      const h = harness();
      const { organizationId, actor } = await seedDominatedSeason(h);

      await executeCommand(h.services, actor, closeSeason, { seasonId: SEASON_ID });
      const atClosing = await h.seasonRewards(organizationId, SEASON_ID);
      await executeCommand(h.services, actor, closeEdition, {
        editionId: OFF_SEASON_ID,
        version: 1,
      });

      expect(atClosing).toEqual([
        ['seasonChampion', ZEPHYR_ID],
        ['mostGames', BRISE_ID],
      ]);
      expect(await h.seasonRewards(organizationId, SEASON_ID)).toEqual(atClosing);
    });

    it('une saison clôturée avant cette règle garde ses cumuls à chaque recalcul', async () => {
      const h = harness();
      const { organizationId, actor } = await seedDominatedSeason(h);
      await h.closeSeasonWithoutRewardRules(organizationId, SEASON_ID);

      await executeCommand(h.services, actor, closeEdition, {
        editionId: OFF_SEASON_ID,
        version: 1,
      });

      expect(await h.seasonRewards(organizationId, SEASON_ID)).toEqual([
        ['seasonChampion', ZEPHYR_ID],
        ['mostEventMvps', ZEPHYR_ID],
      ]);
    });
  });
}

/** Zéphyr, déjà MVP de soirée, finit premier ; Brise a assez de parties pour être classée. */
async function seedDominatedSeason({ seed, addPublishedMatch }: CommandHarness): Promise<{
  readonly organizationId: string;
  readonly actor: Actor;
}> {
  const { organizationId, adminId } = await seed();
  for (const playerId of [ZEPHYR_ID, BRISE_ID]) {
    for (let game = 0; game < 5; game += 1) {
      await addPublishedMatch(organizationId, LEAGUE_ID, playerId);
    }
  }
  return { organizationId, actor: { userId: adminId, organizationId } };
}
