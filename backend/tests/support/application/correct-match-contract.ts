import { describe, expect, it } from 'vitest';
import {
  closeSeason,
  correctMatch,
  executeCommand,
  publishEdition,
  recordMatch,
} from '#application/index.ts';
import type { MatchEntry } from '#domain/index.ts';
import type { CommandHarness } from './command-harness.ts';
import { BRISE_ID, LEAGUE_ID, MATCH_ID, OFF_SEASON_ID, SEASON_ID, ZEPHYR_ID } from './fixture.ts';
import { giveV1EventMvp, matchEntry, startWithPlayers, withChampion } from './match-entry.ts';

/**
 * Corriger un match (cas d'usage A2, ADR 0049), contre chaque implémentation
 * des ports. `MATCH_ID` est le seul match de `LEAGUE_ID` : publié, gagné par
 * Zéphyr, MVP de soirée.
 */
export function describeCorrectMatchContract(name: string, harness: () => CommandHarness): void {
  describe(`corriger un match : ${name}`, () => {
    it('un brouillon corrigé garde son identifiant, son numéro, et reste un brouillon', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const { matchId } = await executeCommand(h.services, actor, recordMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...matchEntry(ids),
      });

      const outcome = await executeCommand(h.services, actor, correctMatch, {
        editionId: LEAGUE_ID,
        version: 2,
        matchId,
        ...matchEntry(ids),
        durationSeconds: 2000,
        winner: 'A',
      });

      expect(outcome).toEqual({
        editionId: LEAGUE_ID,
        matchId,
        eventMvpRemoved: false,
        version: 3,
      });
      const match = await h.recordedMatch(organizationId, matchId);
      expect(match).toMatchObject({
        editionId: LEAGUE_ID,
        matchNumber: 2,
        draft: true,
        winnerTeam: 'Noxus',
        durationSeconds: 2000,
      });
      expect(match?.performances).toHaveLength(10);
      expect(match?.performances[0]).toMatchObject({ playerId: ids[0], result: 'win' });
    });

    it('un match publié corrigé reste publié, et les notes suivent aussitôt', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);

      await executeCommand(h.services, actor, correctMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        matchId: MATCH_ID,
        ...matchEntry(ids),
      });

      expect(await h.publishedMatchIds(organizationId)).toEqual([MATCH_ID]);
      expect((await h.recordedMatch(organizationId, MATCH_ID))?.matchNumber).toBe(1);
      const ratings = await h.seasonRatings(organizationId, SEASON_ID);
      expect([...ratings.keys()].toSorted()).toEqual([...ids].toSorted());
    });

    it('passe dans une saison clôturée', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      await executeCommand(h.services, actor, closeSeason, { seasonId: SEASON_ID });

      await executeCommand(h.services, actor, correctMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        matchId: MATCH_ID,
        ...matchEntry(ids),
      });

      expect((await h.recordedMatch(organizationId, MATCH_ID))?.winnerTeam).toBe('Ionia');
    });

    it('le MVP de soirée qui n’a plus aucun match publié dans l’édition perd son titre', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);

      const outcome = await executeCommand(h.services, actor, correctMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        matchId: MATCH_ID,
        ...matchEntry(ids),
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

      const outcome = await executeCommand(h.services, actor, correctMatch, {
        editionId: LEAGUE_ID,
        version: 2,
        matchId: MATCH_ID,
        ...matchEntry(ids),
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

      const outcome = await executeCommand(h.services, actor, correctMatch, {
        editionId: LEAGUE_ID,
        version: 2,
        matchId,
        ...matchEntry(ids),
      });

      expect(outcome.eventMvpRemoved).toBe(true);
      expect(await h.eventMvp(organizationId, LEAGUE_ID)).toBeNull();
    });

    it('un MVP de la v1 sans match dans l’édition garde son titre quand on en corrige un', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      await giveV1EventMvp(h, organizationId, LEAGUE_ID, BRISE_ID);

      const outcome = await executeCommand(h.services, actor, correctMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        matchId: MATCH_ID,
        ...matchEntry(ids),
      });

      expect(outcome.eventMvpRemoved).toBe(false);
      expect(await h.eventMvp(organizationId, LEAGUE_ID)).toBe(BRISE_ID);
    });

    it('le MVP de soirée qui joue encore l’édition garde son titre', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);

      const outcome = await executeCommand(h.services, actor, correctMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        matchId: MATCH_ID,
        ...matchEntry([ZEPHYR_ID, ...ids]),
      });

      expect(outcome.eventMvpRemoved).toBe(false);
      expect(await h.eventMvp(organizationId, LEAGUE_ID)).toBe(ZEPHYR_ID);
    });

    it.each([
      ['garde son titre s’il joue encore le match', true],
      ['le perd s’il n’y joue plus', false],
    ])('le MVP du match, venu de la v1, %s', async (_case, stillPlays) => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      await h.setMatchMvp(organizationId, MATCH_ID, ZEPHYR_ID);

      await executeCommand(h.services, actor, correctMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        matchId: MATCH_ID,
        ...matchEntry(stillPlays ? [ZEPHYR_ID, ...ids] : ids),
      });

      expect((await h.recordedMatch(organizationId, MATCH_ID))?.mvpPlayerId).toBe(
        stillPlays ? ZEPHYR_ID : null,
      );
    });

    it('corriger la feuille d’un match publié met à jour les nouveaux du récap', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const { matchId } = await executeCommand(h.services, actor, recordMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...matchEntry(ids),
      });
      await executeCommand(h.services, actor, publishEdition, { editionId: LEAGUE_ID, version: 2 });
      const newcomers = async () =>
        (await h.recaps(organizationId)).flatMap((recap) => recap.newcomerIds).toSorted();
      expect(await newcomers()).toEqual(ids.toSorted());

      // Zéphyr, déjà noté, avait joué à la place du premier.
      await executeCommand(h.services, actor, correctMatch, {
        editionId: LEAGUE_ID,
        version: 3,
        matchId,
        ...matchEntry([ZEPHYR_ID, ...ids.slice(1)]),
      });

      expect(await newcomers()).toEqual(ids.slice(1).toSorted());
    });

    it('cocher la finale oubliée d’un match publié donne son vainqueur à l’édition', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const { matchId } = await executeCommand(h.services, actor, recordMatch, {
        editionId: OFF_SEASON_ID,
        version: 1,
        ...matchEntry(ids),
      });
      await executeCommand(h.services, actor, publishEdition, {
        editionId: OFF_SEASON_ID,
        version: 2,
      });
      const correct = (version: number, entry: MatchEntry) =>
        executeCommand(h.services, actor, correctMatch, {
          editionId: OFF_SEASON_ID,
          version,
          matchId,
          ...entry,
        });

      await correct(3, { ...matchEntry(ids), isFinal: true });
      expect(await h.recaps(organizationId)).toMatchObject([{ winnerTeam: 'Ionia' }]);

      await correct(4, matchEntry(ids));
      expect(await h.recaps(organizationId)).toMatchObject([{ winnerTeam: null }]);
    });

    it('le nom d’une équipe se corrige dans une finale d’une seule manche', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const { matchId } = await executeCommand(h.services, actor, recordMatch, {
        editionId: OFF_SEASON_ID,
        version: 1,
        ...matchEntry(ids),
        isFinal: true,
      });

      await executeCommand(h.services, actor, correctMatch, {
        editionId: OFF_SEASON_ID,
        version: 2,
        matchId,
        ...matchEntry(ids),
        teams: ['Noxus', 'Demacia'],
        isFinal: true,
      });

      expect((await h.recordedMatch(organizationId, matchId))?.winnerTeam).toBe('Demacia');
    });

    it('dans une finale en plusieurs manches, il est refusé, et le message dit quoi faire', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const final = { ...matchEntry(ids), isFinal: true };
      const { matchId } = await executeCommand(h.services, actor, recordMatch, {
        editionId: OFF_SEASON_ID,
        version: 1,
        ...final,
      });
      await executeCommand(h.services, actor, recordMatch, {
        editionId: OFF_SEASON_ID,
        version: 2,
        ...final,
      });

      await expect(
        executeCommand(h.services, actor, correctMatch, {
          editionId: OFF_SEASON_ID,
          version: 3,
          matchId,
          ...final,
          teams: ['Noxus', 'Demacia'],
        }),
      ).rejects.toMatchObject({
        reason: 'conflict',
        message: expect.stringContaining('Décochez « Finale » sur les autres manches') as string,
      });
      expect((await h.edition(organizationId, OFF_SEASON_ID))?.version).toBe(3);
    });

    it('cocher la finale d’un match entre d’autres équipes est refusé, sans ce conseil', async () => {
      const h = harness();
      const { actor, ids } = await startWithPlayers(h);
      await executeCommand(h.services, actor, recordMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...matchEntry(ids),
        isFinal: true,
      });

      await expect(
        executeCommand(h.services, actor, correctMatch, {
          editionId: LEAGUE_ID,
          version: 2,
          matchId: MATCH_ID,
          ...matchEntry(ids),
          teams: ['Noxus', 'Demacia'],
          isFinal: true,
        }),
      ).rejects.toMatchObject({
        reason: 'conflict',
        message: expect.not.stringContaining('Décochez') as string,
      });
    });

    it('refuse une feuille incohérente', async () => {
      const h = harness();
      const { actor, ids } = await startWithPlayers(h);

      await expect(
        executeCommand(h.services, actor, correctMatch, {
          editionId: LEAGUE_ID,
          version: 1,
          matchId: MATCH_ID,
          ...matchEntry([...ids.slice(0, 9), ids[0] ?? '']),
        }),
      ).rejects.toMatchObject({ reason: 'conflict' });
    });

    it('refuse un champion inconnu, en disant lequel et à quelle place', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);

      await expect(
        executeCommand(h.services, actor, correctMatch, {
          editionId: LEAGUE_ID,
          version: 1,
          matchId: MATCH_ID,
          ...withChampion(matchEntry(ids), 'Garenn'),
        }),
      ).rejects.toMatchObject({
        reason: 'conflict',
        message: expect.stringContaining('« Garenn » au JGL du côté B') as string,
      });
      expect((await h.edition(organizationId, LEAGUE_ID))?.version).toBe(1);
    });

    it('enregistre un champion sous son nom officiel, quelle que soit son écriture', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);

      const { matchId } = await executeCommand(h.services, actor, correctMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        matchId: MATCH_ID,
        ...withChampion(matchEntry(ids), 'ksante'),
      });

      const match = await h.recordedMatch(organizationId, matchId);
      expect(match?.performances[3]?.champion).toBe("K'Sante");
    });

    it('refuse une version périmée, un match d’une autre édition et un simple membre', async () => {
      const h = harness();
      const { organizationId, actor, memberId, ids } = await startWithPlayers(h);
      const input = { editionId: LEAGUE_ID, version: 1, matchId: MATCH_ID, ...matchEntry(ids) };

      await expect(
        executeCommand(h.services, actor, correctMatch, { ...input, version: 7 }),
      ).rejects.toMatchObject({ reason: 'stale_version' });
      await expect(
        executeCommand(h.services, actor, correctMatch, { ...input, editionId: OFF_SEASON_ID }),
      ).rejects.toMatchObject({ reason: 'not_found' });
      await expect(
        executeCommand(h.services, { userId: memberId, organizationId }, correctMatch, input),
      ).rejects.toMatchObject({ reason: 'forbidden' });
    });
  });
}
