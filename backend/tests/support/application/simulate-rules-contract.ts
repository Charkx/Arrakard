import { describe, expect, it } from 'vitest';
import {
  closeSeason,
  createEdition,
  executeCommand,
  openSeason,
  publishPatchNote,
  readRulesSimulation,
} from '#application/index.ts';
import type { CommandHarness } from './command-harness.ts';
import { BRISE_ID, LEAGUE_ID, SEASON_ID, SIROCCO_ID, ZEPHYR_ID } from './fixture.ts';
import { INHOUSE, PATCH_NOTE, seedWithInhouse } from './patch-note-contract.ts';

/**
 * La simulation d'une formule (ADR 0042), lue par un admin, contre chaque implémentation
 * des ports. La formule d'origine du jeu d'essai est `v1`. Brise n'y joue qu'en In House :
 * elle a une note avec `v1`, aucune avec `e1_e2`.
 */
export function describeSimulateRulesContract(name: string, harness: () => CommandHarness): void {
  describe(`simuler une formule : ${name}`, () => {
    it('un admin lit l’avant/après de toute la saison active, face à la dernière formule', async () => {
      const { services, admin } = await seedWithInhouse(harness());

      const simulation = await readRulesSimulation(services, admin, { rules: 'e1_e2' });

      expect(simulation).toMatchObject({
        rules: 'e1_e2',
        previousRules: 'v1',
        seasonId: SEASON_ID,
      });
      expect(simulation.players.map((p) => p.playerId)).toEqual([ZEPHYR_ID, SIROCCO_ID, BRISE_ID]);
      expect(simulation.players[2]).toEqual({
        playerId: BRISE_ID,
        dominantRole: 'MID',
        ratingBefore: expect.any(Number) as number,
        ratingAfter: null,
        tierBefore: expect.any(String) as string,
        tierAfter: null,
      });
    });

    it('n’écrit rien : ni note de patch, ni journal, ni recalcul', async () => {
      const { services, seed, patchNotes, commandLog, hasProjections } = harness();
      const { organizationId, adminId } = await seed();

      const { players } = await readRulesSimulation(
        services,
        { userId: adminId, organizationId },
        { rules: 'e1_e2' },
      );

      expect(players).toHaveLength(2);
      expect(await patchNotes(organizationId)).toEqual([]);
      expect(await commandLog(organizationId)).toEqual([]);
      expect(await hasProjections(organizationId)).toBe(false);
    });

    it('publier la formule simulée donne une note de patch au même avant/après', async () => {
      const { services, admin, organizationId, patchNotes, patchNoteShifts } =
        await seedWithInhouse(harness());
      const simulation = await readRulesSimulation(services, admin, { rules: 'e1_e2' });

      const { patchNoteId, previousRules, seasonId } = await executeCommand(
        services,
        admin,
        publishPatchNote,
        { ...PATCH_NOTE, rules: simulation.rules },
      );

      expect((await patchNotes(organizationId)).map((n) => [n.id, n.rules])).toEqual([
        [patchNoteId, 'e1_e2'],
      ]);
      expect({ previousRules, seasonId }).toEqual({
        previousRules: simulation.previousRules,
        seasonId: simulation.seasonId,
      });
      expect(simulation.players).toHaveLength(3);
      expect(await patchNoteShifts(organizationId)).toEqual(
        simulation.players.map((shift) => ({ patchNoteId, ...shift })),
      );
    });

    it('après une note de patch, elle part de sa formule, pas de celle d’origine', async () => {
      const { services, admin, tomorrow } = await seedWithInhouse(harness());
      await executeCommand(services, admin, publishPatchNote, PATCH_NOTE);

      const { previousRules, players } = await readRulesSimulation(tomorrow, admin, {
        rules: 'v1',
      });

      expect(previousRules).toBe('e1_e2');
      expect(players.find((p) => p.playerId === BRISE_ID)).toMatchObject({
        ratingBefore: null,
        ratingAfter: expect.any(Number) as number,
      });
    });

    it('simuler la dernière formule rend toute la saison, sans changement', async () => {
      const { services, admin } = await seedWithInhouse(harness());

      const { rules, previousRules, players } = await readRulesSimulation(services, admin, {
        rules: 'v1',
      });

      expect([rules, previousRules]).toEqual(['v1', 'v1']);
      expect(players).toHaveLength(3);
      for (const p of players) expect(p.ratingAfter).toBe(p.ratingBefore);
    });

    it('les brouillons n’y comptent pas', async () => {
      const { services, admin, organizationId, addDraftMatch } = await seedWithInhouse(harness());
      const before = await readRulesSimulation(services, admin, { rules: 'e1_e2' });
      await addDraftMatch(organizationId, LEAGUE_ID);

      const after = await readRulesSimulation(services, admin, { rules: 'e1_e2' });

      expect(after).toEqual(before);
    });

    it('ne compare que la saison active : une saison clôturée n’y est pas', async () => {
      const { services, admin, organizationId, tomorrow, addPublishedMatch } =
        await seedWithInhouse(harness());
      await executeCommand(services, admin, closeSeason, { seasonId: SEASON_ID });
      const { seasonId } = await executeCommand(tomorrow, admin, openSeason, {
        name: 'Saison 4',
        year: 2027,
      });
      const { editionId } = await executeCommand(tomorrow, admin, createEdition, {
        ...INHOUSE,
        seasonId,
      });
      await addPublishedMatch(organizationId, editionId, BRISE_ID);

      const simulation = await readRulesSimulation(tomorrow, admin, { rules: 'e1_e2' });

      expect(simulation.seasonId).toBe(seasonId);
      expect(simulation.players.map((p) => p.playerId)).toEqual([BRISE_ID]);
    });

    it('sans saison active, elle est vide et le dit, sans erreur', async () => {
      const { services, admin } = await seedWithInhouse(harness());
      await executeCommand(services, admin, closeSeason, { seasonId: SEASON_ID });

      const simulation = await readRulesSimulation(services, admin, { rules: 'e1_e2' });

      expect(simulation).toEqual({
        rules: 'e1_e2',
        previousRules: 'v1',
        seasonId: null,
        players: [],
      });
    });

    it('un simple membre ne simule pas, ni l’admin d’une autre organisation', async () => {
      const { services, organizationId, memberId, otherAdminId } = await seedWithInhouse(harness());

      for (const userId of [memberId, otherAdminId]) {
        await expect(
          readRulesSimulation(services, { userId, organizationId }, { rules: 'e1_e2' }),
        ).rejects.toMatchObject({ reason: 'forbidden' });
      }
    });
  });
}
