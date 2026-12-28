import { describe, expect, it } from 'vitest';
import {
  createEdition,
  createTeam,
  executeCommand,
  importEdition,
  recordMatch,
} from '#application/index.ts';
import type { RoleLine } from '#domain/index.ts';
import type { CommandHarness } from './command-harness.ts';
import { LEAGUE_ID, OFF_SEASON_ID, SEASON_ID } from './fixture.ts';
import { ROLES, sheetMatch } from './sheet-rows.ts';

/**
 * Importer le fichier Excel d'une édition, cas simple (cas d'usage A1,
 * ADR 0038), contre chaque implémentation des ports. `OFF_SEASON_ID` est une
 * In House sans match ; `LEAGUE_ID` une ligue qui a déjà un match.
 */
export function describeImportEditionContract(name: string, harness: () => CommandHarness): void {
  describe(`importer un fichier Excel : ${name}`, () => {
    it('les matchs du fichier sont en brouillon, avec les mêmes faits qu’une saisie à la main', async () => {
      const { services, seed, addPlayers, recordedMatch } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      const ids = await addPlayers(organizationId, 10);

      const imported = await executeCommand(services, actor, importEdition, {
        editionId: OFF_SEASON_ID,
        version: 1,
        rows: [...sheetMatch(1), ...sheetMatch(2)],
      });
      const typed = await executeCommand(services, actor, recordMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        durationSeconds: 32 * 60 + 10,
        winner: 'B',
        teams: ['Noxus', 'Ionia'],
        lines: ROLES.map((role, i): RoleLine => ({
          role,
          sides: [
            {
              playerId: ids[i] ?? '',
              champion: 'Ornn',
              kills: i,
              deaths: 2,
              assists: 5,
              gold: 9500,
            },
            {
              playerId: ids[i + 5] ?? '',
              champion: 'Sion',
              kills: i + 1,
              deaths: 2,
              assists: 5,
              gold: 9500,
            },
          ],
        })),
      });

      expect(imported.version).toBe(3);
      const [first, second] = await Promise.all(
        imported.matchIds.map((matchId) => recordedMatch(organizationId, matchId)),
      );
      const byHand = await recordedMatch(organizationId, typed.matchId);
      // Mêmes faits qu'une saisie : seuls l'édition et le numéro diffèrent.
      expect(first).toEqual({ ...byHand, editionId: OFF_SEASON_ID, matchNumber: 1 });
      expect(second).toEqual({ ...byHand, editionId: OFF_SEASON_ID, matchNumber: 2 });
    });

    it('un pseudo écrit avec le tag d’une équipe connue est reconnu', async () => {
      const { services, seed, addPlayers } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await addPlayers(organizationId, 10);
      await executeCommand(services, actor, createTeam, {
        tag: 'NOX',
        name: 'Noxus',
        divisions: [],
      });

      const outcome = await executeCommand(services, actor, importEdition, {
        editionId: OFF_SEASON_ID,
        version: 1,
        rows: sheetMatch(1, {
          names: (i) => (i <= 5 ? `NOX Joueur ${String(i)}` : `Joueur ${String(i)}`),
        }),
      });

      expect(outcome.matchIds).toHaveLength(1);
    });

    it('sans décision, un pseudo inconnu refuse l’import, et rien n’est écrit', async () => {
      const { services, seed, addPlayers, edition } = harness();
      const { organizationId, adminId } = await seed();
      await addPlayers(organizationId, 9);

      await expect(
        executeCommand(services, { userId: adminId, organizationId }, importEdition, {
          editionId: OFF_SEASON_ID,
          version: 1,
          rows: sheetMatch(1),
        }),
      ).rejects.toMatchObject({
        reason: 'conflict',
        message: expect.stringContaining('« Joueur 10 »') as string,
      });
      expect((await edition(organizationId, OFF_SEASON_ID))?.version).toBe(1);
    });

    it('un fichier mal formé est refusé, avec un message qui nomme la ligne', async () => {
      const { services, seed, addPlayers } = harness();
      const { organizationId, adminId } = await seed();
      await addPlayers(organizationId, 10);
      const rows = sheetMatch(1).map((row) =>
        row.line === 5 ? { ...row, cells: { ...row.cells, 'K.1': 'trois' } } : row,
      );

      await expect(
        executeCommand(services, { userId: adminId, organizationId }, importEdition, {
          editionId: OFF_SEASON_ID,
          version: 1,
          rows,
        }),
      ).rejects.toMatchObject({
        reason: 'conflict',
        message: expect.stringContaining('Ligne 5 (match 1)') as string,
      });
    });

    it('refuse un champion inconnu, en disant lequel et à quelle place, et rien n’est écrit', async () => {
      const { services, seed, addPlayers, edition } = harness();
      const { organizationId, adminId } = await seed();
      await addPlayers(organizationId, 10);
      const rows = sheetMatch(1).map((row) =>
        row.line === 4 ? { ...row, cells: { ...row.cells, 'CHAMPION.1': 'Garenn' } } : row,
      );

      await expect(
        executeCommand(services, { userId: adminId, organizationId }, importEdition, {
          editionId: OFF_SEASON_ID,
          version: 1,
          rows,
        }),
      ).rejects.toMatchObject({
        reason: 'conflict',
        message: expect.stringContaining(
          'Ligne 4 (match 1) : champion « Garenn » inconnu au JGL pour l’équipe B.',
        ) as string,
      });
      expect((await edition(organizationId, OFF_SEASON_ID))?.version).toBe(1);
    });

    it('enregistre un champion sous son nom officiel, quelle que soit son écriture', async () => {
      const { services, seed, addPlayers, recordedMatch } = harness();
      const { organizationId, adminId } = await seed();
      await addPlayers(organizationId, 10);
      const rows = sheetMatch(1).map((row) =>
        row.line === 4 ? { ...row, cells: { ...row.cells, 'CHAMPION.1': 'ksante' } } : row,
      );

      const { matchIds } = await executeCommand(
        services,
        { userId: adminId, organizationId },
        importEdition,
        { editionId: OFF_SEASON_ID, version: 1, rows },
      );

      const match = await recordedMatch(organizationId, matchIds[0] ?? '');
      expect(match?.performances[3]?.champion).toBe("K'Sante");
    });

    it('une feuille sans les colonnes attendues est refusée, en les nommant', async () => {
      const { services, seed } = harness();
      const { organizationId, adminId } = await seed();

      await expect(
        executeCommand(services, { userId: adminId, organizationId }, importEdition, {
          editionId: OFF_SEASON_ID,
          version: 1,
          rows: [{ line: 3, cells: { MATCH: 1, JOUEUR: 'Zéphyr' } }],
        }),
      ).rejects.toMatchObject({
        reason: 'conflict',
        message: expect.stringContaining('colonne(s) manquante(s)') as string,
      });
    });

    it('un gagnant qui n’est aucune des deux équipes refuse l’import', async () => {
      const { services, seed, addPlayers } = harness();
      const { organizationId, adminId } = await seed();
      await addPlayers(organizationId, 10);
      const rows = sheetMatch(1).map((row) => ({
        ...row,
        cells: { ...row.cells, GAGNANT: 'Demacia' },
      }));

      await expect(
        executeCommand(services, { userId: adminId, organizationId }, importEdition, {
          editionId: OFF_SEASON_ID,
          version: 1,
          rows,
        }),
      ).rejects.toMatchObject({
        reason: 'conflict',
        message: expect.stringContaining('Match 1 : le gagnant « Demacia »') as string,
      });
    });

    it('dans une ligue, une équipe inconnue sans décision refuse l’import', async () => {
      const { services, seed, addPlayers } = harness();
      const { organizationId, adminId } = await seed();
      const actor = { userId: adminId, organizationId };
      await addPlayers(organizationId, 10);
      const { editionId } = await executeCommand(services, actor, createEdition, {
        name: 'Ligue D2, journée 1',
        type: 'league_div2',
        date: '2026-11-25',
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
      });

      await expect(
        executeCommand(services, actor, importEdition, {
          editionId,
          version: 1,
          rows: sheetMatch(1),
        }),
      ).rejects.toMatchObject({
        reason: 'conflict',
        message: expect.stringContaining('« Noxus »') as string,
      });
    });

    it('une édition qui a déjà des matchs n’est pas importée', async () => {
      const { services, seed, addPlayers } = harness();
      const { organizationId, adminId } = await seed();
      await addPlayers(organizationId, 10);

      await expect(
        executeCommand(services, { userId: adminId, organizationId }, importEdition, {
          editionId: LEAGUE_ID,
          version: 1,
          rows: sheetMatch(1),
        }),
      ).rejects.toMatchObject({
        reason: 'conflict',
        message: expect.stringContaining('déjà des matchs') as string,
      });
    });

    it('l’édition d’une autre organisation est introuvable', async () => {
      const { services, seed } = harness();
      const { otherOrganizationId, otherAdminId } = await seed();

      await expect(
        executeCommand(
          services,
          { userId: otherAdminId, organizationId: otherOrganizationId },
          importEdition,
          { editionId: OFF_SEASON_ID, version: 1, rows: sheetMatch(1) },
        ),
      ).rejects.toMatchObject({ reason: 'not_found' });
    });

    it('un simple membre n’importe pas', async () => {
      const { services, seed, addPlayers } = harness();
      const { organizationId, memberId } = await seed();
      await addPlayers(organizationId, 10);

      await expect(
        executeCommand(services, { userId: memberId, organizationId }, importEdition, {
          editionId: OFF_SEASON_ID,
          version: 1,
          rows: sheetMatch(1),
        }),
      ).rejects.toMatchObject({ reason: 'forbidden' });
    });
  });
}
