import { describe, expect, it } from 'vitest';
import {
  changeEventMvp,
  closeSeason,
  deleteMatch,
  executeCommand,
  publishEdition,
  recordMatch,
  type Actor,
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
import { giveV1EventMvp, matchEntry, startWithPlayers } from './match-entry.ts';

/**
 * Changer ou retirer le MVP de soirée sans publier (ADR 0050), et quel récap le
 * montre après une suppression (ADR 0052), contre chaque implémentation des
 * ports. `LEAGUE_ID` a un match publié, sans publication : Zéphyr, MVP de soirée,
 * y bat Sirocco. `OFF_SEASON_ID` n'a encore rien.
 */
export function describeChangeEventMvpContract(name: string, harness: () => CommandHarness): void {
  describe(`changer le MVP de soirée : ${name}`, () => {
    it('un joueur d’un match publié devient le MVP de l’édition', async () => {
      const h = harness();
      const { organizationId, actor } = await startWithPlayers(h);

      const outcome = await executeCommand(h.services, actor, changeEventMvp, {
        editionId: LEAGUE_ID,
        version: 1,
        eventMvpPlayerId: SIROCCO_ID,
      });

      expect(outcome).toEqual({ editionId: LEAGUE_ID, eventMvpPlayerId: SIROCCO_ID, version: 2 });
      expect(await h.eventMvp(organizationId, LEAGUE_ID)).toBe(SIROCCO_ID);
      expect(await h.edition(organizationId, LEAGUE_ID)).toMatchObject({ version: 2 });
    });

    it('le récap de la publication qui en avait désigné un montre le nouveau', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const day1 = await publishMatchday(h, actor, ids, 1, ids[0]);
      const day2 = await publishMatchday(h, actor, ids, 2);

      await executeCommand(h.services, actor, changeEventMvp, {
        editionId: OFF_SEASON_ID,
        version: 5,
        eventMvpPlayerId: ids[7] ?? '',
      });

      expect(await recapMvps(h, organizationId, day1, day2)).toEqual([ids[7], null]);
    });

    it('sans MVP désigné en publiant, le récap de la dernière publication le montre', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const day1 = await publishMatchday(h, actor, ids, 1);
      const day2 = await publishMatchday(h, actor, ids, 2);

      await executeCommand(h.services, actor, changeEventMvp, {
        editionId: OFF_SEASON_ID,
        version: 5,
        eventMvpPlayerId: ids[7] ?? '',
      });

      expect(await recapMvps(h, organizationId, day1, day2)).toEqual([null, ids[7]]);
    });

    it('retirer le MVP le retire de l’édition et du récap', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const day1 = await publishMatchday(h, actor, ids, 1, ids[0]);

      await executeCommand(h.services, actor, changeEventMvp, {
        editionId: OFF_SEASON_ID,
        version: 3,
        eventMvpPlayerId: null,
      });

      expect(await h.eventMvp(organizationId, OFF_SEASON_ID)).toBeNull();
      expect(await recapMvps(h, organizationId, day1)).toEqual([null]);
    });

    it('après un retrait, le MVP suivant va au récap de la dernière publication', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const day1 = await publishMatchday(h, actor, ids, 1, ids[0]);
      const day2 = await publishMatchday(h, actor, ids, 2);
      await executeCommand(h.services, actor, changeEventMvp, {
        editionId: OFF_SEASON_ID,
        version: 5,
        eventMvpPlayerId: null,
      });

      await executeCommand(h.services, actor, changeEventMvp, {
        editionId: OFF_SEASON_ID,
        version: 6,
        eventMvpPlayerId: ids[7] ?? '',
      });

      expect(await recapMvps(h, organizationId, day1, day2)).toEqual([null, ids[7]]);
    });

    it('un titre perdu avec son dernier match efface aussi la désignation', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      // Zéphyr ne joue que la première journée, où il est désigné.
      const others = ids.slice(1);
      const { matchId } = await publishMatchday(h, actor, [ZEPHYR_ID, ...others], 1, ZEPHYR_ID);
      await publishMatchday(h, actor, ids, 2);

      await executeCommand(h.services, actor, deleteMatch, {
        editionId: OFF_SEASON_ID,
        version: 5,
        matchId,
      });

      expect((await h.publications(organizationId)).map((p) => p.designatesEventMvp)).toEqual([
        false,
        false,
      ]);
    });

    it('la publication qui le désigne est vidée : il passe au récap de la dernière', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const day1 = await publishMatchday(h, actor, ids, 1, ids[0]);
      const day2 = await publishMatchday(h, actor, ids, 2);
      const day3 = await publishMatchday(h, actor, ids, 3);

      const outcome = await executeCommand(h.services, actor, deleteMatch, {
        editionId: OFF_SEASON_ID,
        version: 7,
        matchId: day1.matchId,
      });

      expect(outcome.eventMvpRemoved).toBe(false);
      expect(await h.eventMvp(organizationId, OFF_SEASON_ID)).toBe(ids[0]);
      expect(await recapMvps(h, organizationId, day1, day2, day3)).toEqual([null, null, ids[0]]);
    });

    it('la seule publication est vidée : il garde son titre, et aucun récap ne le montre', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      // Un match de la v1, publié sans publication.
      await h.addPublishedMatch(organizationId, OFF_SEASON_ID, ids[0] ?? '');
      const day1 = await publishMatchday(h, actor, ids, 1, ids[0]);

      const outcome = await executeCommand(h.services, actor, deleteMatch, {
        editionId: OFF_SEASON_ID,
        version: 3,
        matchId: day1.matchId,
      });

      expect(outcome.eventMvpRemoved).toBe(false);
      expect(await h.eventMvp(organizationId, OFF_SEASON_ID)).toBe(ids[0]);
      expect(await recapMvps(h, organizationId, day1)).toEqual([null]);
    });

    it('un MVP de la v1 sans match passe aussi au récap de la dernière', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const day1 = await publishMatchday(h, actor, ids, 1);
      const day2 = await publishMatchday(h, actor, ids, 2);
      await giveV1EventMvp(h, organizationId, OFF_SEASON_ID, BRISE_ID, day1.publicationId);

      await executeCommand(h.services, actor, deleteMatch, {
        editionId: OFF_SEASON_ID,
        version: 5,
        matchId: day1.matchId,
      });

      expect(await h.eventMvp(organizationId, OFF_SEASON_ID)).toBe(BRISE_ID);
      expect(await recapMvps(h, organizationId, day1, day2)).toEqual([null, BRISE_ID]);
    });

    it('supprimer un autre match ne déplace pas la désignation', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const day1 = await publishMatchday(h, actor, ids, 1, ids[0]);
      const day2 = await publishMatchday(h, actor, ids, 2);
      const day3 = await publishMatchday(h, actor, ids, 3);

      await executeCommand(h.services, actor, deleteMatch, {
        editionId: OFF_SEASON_ID,
        version: 7,
        matchId: day3.matchId,
      });

      expect(await recapMvps(h, organizationId, day1, day2, day3)).toEqual([ids[0], null, null]);
    });

    it('ne touche pas aux publications d’une autre édition', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      const day1 = await publishMatchday(h, actor, ids, 1, ids[0]);

      await executeCommand(h.services, actor, changeEventMvp, {
        editionId: LEAGUE_ID,
        version: 1,
        eventMvpPlayerId: null,
      });

      expect(await recapMvps(h, organizationId, day1)).toEqual([ids[0]]);
    });

    it('c’est permis dans une saison clôturée, et les notes ne bougent pas', async () => {
      const h = harness();
      const { organizationId, actor } = await startWithPlayers(h);
      await executeCommand(h.services, actor, closeSeason, { seasonId: SEASON_ID });
      const before = await h.seasonRatings(organizationId, SEASON_ID);

      await executeCommand(h.services, actor, changeEventMvp, {
        editionId: LEAGUE_ID,
        version: 1,
        eventMvpPlayerId: SIROCCO_ID,
      });

      expect(await h.eventMvp(organizationId, LEAGUE_ID)).toBe(SIROCCO_ID);
      expect(before.size).toBe(2);
      expect(await h.seasonRatings(organizationId, SEASON_ID)).toEqual(before);
    });

    it('refuse un joueur qui n’a joué que des brouillons, ou une autre édition', async () => {
      const h = harness();
      const { organizationId, actor, ids } = await startWithPlayers(h);
      await executeCommand(h.services, actor, recordMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...matchEntry(ids),
      });
      await h.addPublishedMatch(organizationId, OFF_SEASON_ID, BRISE_ID);

      for (const eventMvpPlayerId of [ids[0] ?? '', BRISE_ID]) {
        await expect(
          executeCommand(h.services, actor, changeEventMvp, {
            editionId: LEAGUE_ID,
            version: 2,
            eventMvpPlayerId,
          }),
        ).rejects.toMatchObject({ reason: 'conflict' });
      }
      expect(await h.eventMvp(organizationId, LEAGUE_ID)).toBe(ZEPHYR_ID);
    });

    it('refuse une version périmée, une édition inconnue et un simple membre', async () => {
      const h = harness();
      const { organizationId, actor, memberId } = await startWithPlayers(h);
      const input = { editionId: LEAGUE_ID, version: 1, eventMvpPlayerId: SIROCCO_ID };

      await expect(
        executeCommand(h.services, actor, changeEventMvp, { ...input, version: 7 }),
      ).rejects.toMatchObject({ reason: 'stale_version' });
      await expect(
        executeCommand(h.services, actor, changeEventMvp, { ...input, editionId: MATCH_ID }),
      ).rejects.toMatchObject({ reason: 'not_found' });
      await expect(
        executeCommand(h.services, { userId: memberId, organizationId }, changeEventMvp, input),
      ).rejects.toMatchObject({ reason: 'forbidden' });
      expect(await h.eventMvp(organizationId, LEAGUE_ID)).toBe(ZEPHYR_ID);
    });
  });
}

/** Une journée publiée : son match et sa publication. */
interface Matchday {
  readonly matchId: string;
  readonly publicationId: string;
}

/**
 * Saisit et publie la journée `day` de `OFF_SEASON_ID`, un jour après la
 * précédente. Chaque journée avance l'édition de deux versions.
 */
async function publishMatchday(
  { services }: CommandHarness,
  actor: Actor,
  ids: readonly string[],
  day: number,
  eventMvpPlayerId?: string,
): Promise<Matchday> {
  const now = new Date(Date.UTC(2026, 11, day, 20));
  const thatDay = { ...services, clock: { now: () => now } };
  const version = 2 * day - 1;
  const { matchId } = await executeCommand(thatDay, actor, recordMatch, {
    editionId: OFF_SEASON_ID,
    version,
    ...matchEntry(ids),
  });
  const { publicationId } = await executeCommand(thatDay, actor, publishEdition, {
    editionId: OFF_SEASON_ID,
    version: version + 1,
    eventMvpPlayerId,
  });
  return { matchId, publicationId };
}

/** Le MVP que montre le récap de chacune de ces journées, dans leur ordre. */
async function recapMvps(h: CommandHarness, organizationId: string, ...days: Matchday[]) {
  const recaps = await h.recaps(organizationId);
  return days.map(
    (day) => recaps.find((r) => r.publicationId === day.publicationId)?.eventMvpPlayerId,
  );
}
