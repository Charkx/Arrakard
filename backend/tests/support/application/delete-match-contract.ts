import { describe, expect, it } from 'vitest';
import {
  closeSeason,
  deleteMatch,
  executeCommand,
  importEdition,
  publishEdition,
  recordMatch,
} from '#application/index.ts';
import type { CommandHarness } from './command-harness.ts';
import { BRISE_ID, LEAGUE_ID, MATCH_ID, OFF_SEASON_ID, SEASON_ID, ZEPHYR_ID } from './fixture.ts';
import { giveV1EventMvp, matchEntry, startWithPlayers } from './match-entry.ts';
import { sheetMatch } from './sheet-rows.ts';

/**
 * Supprimer un match (cas d'usage A2, ADR 0049), contre chaque implémentation
 * des ports. `MATCH_ID` est le seul match de `LEAGUE_ID` : publié, gagné par
 * Zéphyr, MVP de soirée.
 */
export function describeDeleteMatchContract(name: string, harness: () => CommandHarness): void {
  describe(`supprimer un match : ${name}`, () => {
    it('un brouillon supprimé disparaît ; les autres matchs gardent leur numéro', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const record = (version: number) =>
        executeCommand(h.services, actor, recordMatch, {
          editionId: LEAGUE_ID,
          version,
          ...matchEntry(ids),
        });
      const second = await record(1);
      const third = await record(2);

      const outcome = await executeCommand(h.services, actor, deleteMatch, {
        editionId: LEAGUE_ID,
        version: 3,
        matchId: second.matchId,
      });

      expect(outcome).toEqual({
        editionId: LEAGUE_ID,
        matchId: second.matchId,
        eventMvpRemoved: false,
        version: 4,
      });
      expect(await h.recordedMatch(organizationId, second.matchId)).toBeUndefined();
      expect((await h.recordedMatch(organizationId, third.matchId))?.matchNumber).toBe(3);
    });

    it('un match publié supprimé ne compte plus, même dans une saison clôturée', async () => {
      const h = harness();
      const { organizationId, actor } = await startWithPlayers(h);
      await executeCommand(h.services, actor, closeSeason, { seasonId: SEASON_ID });
      expect((await h.seasonRatings(organizationId, SEASON_ID)).size).toBe(2);

      await executeCommand(h.services, actor, deleteMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        matchId: MATCH_ID,
      });

      expect(await h.publishedMatchIds(organizationId)).toEqual([]);
      expect(await h.performanceMatchIds(organizationId, ZEPHYR_ID)).toEqual([]);
      expect((await h.seasonRatings(organizationId, SEASON_ID)).size).toBe(0);
    });

    it('le MVP de soirée qui n’a plus aucun match publié dans l’édition perd son titre', async () => {
      const h = harness();
      const { organizationId, actor } = await startWithPlayers(h);

      const outcome = await executeCommand(h.services, actor, deleteMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        matchId: MATCH_ID,
      });

      expect(outcome.eventMvpRemoved).toBe(true);
      expect(await h.eventMvp(organizationId, LEAGUE_ID)).toBeNull();
    });

    it('le MVP de soirée qui ne joue plus que des brouillons perd son titre', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      await executeCommand(h.services, actor, recordMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...matchEntry([ZEPHYR_ID, ...ids]),
      });

      const outcome = await executeCommand(h.services, actor, deleteMatch, {
        editionId: LEAGUE_ID,
        version: 2,
        matchId: MATCH_ID,
      });

      expect(outcome.eventMvpRemoved).toBe(true);
      expect(await h.eventMvp(organizationId, LEAGUE_ID)).toBeNull();
    });

    it('un MVP de la v1 qui perd son dernier match, un brouillon, perd son titre', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      await giveV1EventMvp(h, organizationId, LEAGUE_ID, BRISE_ID);
      const { matchId } = await executeCommand(h.services, actor, recordMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...matchEntry([BRISE_ID, ...ids]),
      });

      const outcome = await executeCommand(h.services, actor, deleteMatch, {
        editionId: LEAGUE_ID,
        version: 2,
        matchId,
      });

      expect(outcome.eventMvpRemoved).toBe(true);
      expect(await h.eventMvp(organizationId, LEAGUE_ID)).toBeNull();
    });

    it('une publication dont tous les matchs sont supprimés reste, avec un récap vide', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const { matchId } = await executeCommand(h.services, actor, recordMatch, {
        editionId: OFF_SEASON_ID,
        version: 1,
        ...matchEntry(ids),
        isFinal: true,
      });
      await executeCommand(h.services, actor, publishEdition, {
        editionId: OFF_SEASON_ID,
        version: 2,
        eventMvpPlayerId: ids[5],
      });

      await executeCommand(h.services, actor, deleteMatch, {
        editionId: OFF_SEASON_ID,
        version: 3,
        matchId,
      });

      expect(await h.publications(organizationId)).toMatchObject([{ matchIds: [matchId] }]);
      expect(await h.recaps(organizationId)).toMatchObject([
        { winnerTeam: null, eventMvpPlayerId: null, riserIds: [], newcomerCount: 0 },
      ]);
    });

    it('le même fichier se réimporte une fois le dernier match supprimé, pas avant', async () => {
      const h = harness();
      const { actor } = await startWithPlayers(h);
      const importAt = (version: number) =>
        executeCommand(h.services, actor, importEdition, {
          editionId: OFF_SEASON_ID,
          version,
          rows: [...sheetMatch(1), ...sheetMatch(2)],
        });
      const { matchIds } = await importAt(1);
      const deleteAt = (version: number, matchId = '') =>
        executeCommand(h.services, actor, deleteMatch, {
          editionId: OFF_SEASON_ID,
          version,
          matchId,
        });

      await deleteAt(3, matchIds[0]);
      await expect(importAt(4)).rejects.toMatchObject({ reason: 'already_done' });

      await deleteAt(4, matchIds[1]);
      expect((await importAt(5)).matchIds).toHaveLength(2);
    });

    it('refuse une version périmée, un match d’une autre édition et un simple membre', async () => {
      const h = harness();
      const { organizationId, actor, memberId } = await startWithPlayers(h);
      const input = { editionId: LEAGUE_ID, version: 1, matchId: MATCH_ID };

      await expect(
        executeCommand(h.services, actor, deleteMatch, { ...input, version: 7 }),
      ).rejects.toMatchObject({ reason: 'stale_version' });
      await expect(
        executeCommand(h.services, actor, deleteMatch, { ...input, editionId: OFF_SEASON_ID }),
      ).rejects.toMatchObject({ reason: 'not_found' });
      await expect(
        executeCommand(h.services, { userId: memberId, organizationId }, deleteMatch, input),
      ).rejects.toMatchObject({ reason: 'forbidden' });
      expect(await h.recordedMatch(organizationId, MATCH_ID)).toBeDefined();
    });
  });
}
