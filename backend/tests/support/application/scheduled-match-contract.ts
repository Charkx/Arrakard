import { describe, expect, it } from 'vitest';
import {
  archiveTeam,
  closeSeason,
  correctScheduledMatch,
  createEdition,
  createTeam,
  deleteMatch,
  deleteScheduledMatch,
  executeCommand,
  publishEdition,
  recordMatch,
  ruleScheduledMatch,
  scheduleMatch,
  type Actor,
  type CommandServices,
  type ScheduledMatchEntry,
} from '#application/index.ts';
import type { Division, ScheduledMatchRuling } from '#domain/index.ts';
import { NOW, type CommandHarness } from './command-harness.ts';
import { LEAGUE_ID, MATCH_ID, OFF_SEASON_ID, SEASON_ID } from './fixture.ts';
import { matchEntry, startWithPlayers } from './match-entry.ts';

const UNKNOWN_ID = '00000000-0000-4000-8000-0000000000ff';

/** Les services, avec une horloge arrêtée à cet instant. */
const at = (services: CommandServices, instant: string): CommandServices => ({
  ...services,
  clock: { now: () => new Date(instant) },
});

async function team(
  services: CommandServices,
  actor: Actor,
  tag: string,
  divisions: readonly Division[] = ['div1'],
): Promise<string> {
  const input = { tag, name: `Équipe ${tag}`, divisions };
  return (await executeCommand(services, actor, createTeam, input)).teamId;
}

/** L'organisation d'essai, avec deux équipes de division 1 : Noxus (NOX) et Ionia (ION). */
async function start(h: CommandHarness) {
  const started = await startWithPlayers(h);
  const nox = await team(h.services, started.actor, 'NOX');
  const ion = await team(h.services, started.actor, 'ION');
  const entry: ScheduledMatchEntry = {
    matchday: 3,
    teamIds: [nox, ion],
    date: '2026-12-18',
    time: '21:00',
  };
  return { ...started, nox, ion, entry };
}

/** Enregistre puis publie, à cet instant, une feuille Ionia (A) contre Noxus (B). */
async function play(
  h: CommandHarness,
  { actor, ids }: { actor: Actor; ids: readonly string[] },
  version: number,
  instant = NOW.toISOString(),
): Promise<string> {
  const { matchId } = await executeCommand(h.services, actor, recordMatch, {
    editionId: LEAGUE_ID,
    version,
    ...matchEntry(ids),
    teams: ['ION', 'Équipe NOX'],
  });
  await executeCommand(at(h.services, instant), actor, publishEdition, {
    editionId: LEAGUE_ID,
    version: version + 1,
  });
  return matchId;
}

/** Un match à venir saisi puis tranché : la ligue en est à la version 3. */
async function startRuled(
  h: CommandHarness,
  rulingOf: (teams: { readonly nox: string }) => ScheduledMatchRuling,
) {
  const started = await start(h);
  const { scheduledMatchId } = await executeCommand(h.services, started.actor, scheduleMatch, {
    editionId: LEAGUE_ID,
    version: 1,
    ...started.entry,
  });
  const target = { editionId: LEAGUE_ID, scheduledMatchId };
  await executeCommand(h.services, started.actor, ruleScheduledMatch, {
    ...target,
    version: 2,
    ruling: rulingOf(started),
  });
  return { ...started, target };
}

/**
 * Saisir, corriger et supprimer un match à venir (ADR 0062), contre chaque
 * implémentation des ports. `LEAGUE_ID` est une ligue de division 1.
 */
export function describeScheduledMatchContract(name: string, harness: () => CommandHarness): void {
  describe(`matchs à venir : ${name}`, () => {
    it('un admin saisit un match à venir, à l’heure de Paris', async () => {
      const h = harness();
      const { organizationId, actor, nox, ion, entry } = await start(h);

      const outcome = await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...entry,
      });

      expect(outcome).toEqual({
        editionId: LEAGUE_ID,
        scheduledMatchId: expect.any(String) as string,
        version: 2,
      });
      expect(await h.scheduledMatches(organizationId)).toEqual([
        {
          id: outcome.scheduledMatchId,
          editionId: LEAGUE_ID,
          matchday: 3,
          teamIds: [nox, ion],
          startsAt: '2026-12-18T20:00:00.000Z',
          enteredAt: NOW.toISOString(),
        },
      ]);
      expect((await h.edition(organizationId, LEAGUE_ID))?.version).toBe(2);
      // Les commandes de `start` sont journalisées à la même heure : l'ordre n'est pas garanti.
      const logged = (await h.commandLog(organizationId)).filter(
        ({ command }) => command === 'scheduleMatch',
      );
      expect(logged).toHaveLength(1);
      expect(logged[0]).toMatchObject({ actorUserId: actor.userId, outcome });
    });

    it('ne change aucune note', async () => {
      const h = harness();
      const { organizationId, actor, entry } = await start(h);
      const before = await h.seasonRatings(organizationId, SEASON_ID);

      await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...entry,
      });

      expect(before.size).toBeGreaterThan(0);
      expect(await h.seasonRatings(organizationId, SEASON_ID)).toEqual(before);
    });

    it('un simple membre n’en saisit pas', async () => {
      const h = harness();
      const { organizationId, memberId, entry } = await start(h);

      await expect(
        executeCommand(h.services, { userId: memberId, organizationId }, scheduleMatch, {
          editionId: LEAGUE_ID,
          version: 1,
          ...entry,
        }),
      ).rejects.toMatchObject({ reason: 'forbidden' });
      expect(await h.scheduledMatches(organizationId)).toEqual([]);
    });

    it('refuse une version périmée de l’édition', async () => {
      const h = harness();
      const { organizationId, actor, entry } = await start(h);
      const input = { editionId: LEAGUE_ID, version: 1, ...entry };
      await executeCommand(h.services, actor, scheduleMatch, input);

      await expect(executeCommand(h.services, actor, scheduleMatch, input)).rejects.toMatchObject({
        reason: 'stale_version',
      });
      expect(await h.scheduledMatches(organizationId)).toHaveLength(1);
    });

    it('refuse une édition inconnue, ou qui n’est pas une ligue', async () => {
      const h = harness();
      const { actor, entry } = await start(h);
      const schedule = (editionId: string) =>
        executeCommand(h.services, actor, scheduleMatch, { editionId, version: 1, ...entry });

      await expect(schedule(UNKNOWN_ID)).rejects.toMatchObject({ reason: 'not_found' });
      await expect(schedule(OFF_SEASON_ID)).rejects.toMatchObject({ reason: 'conflict' });
    });

    it('refuse une équipe contre elle-même, inconnue, archivée ou d’une autre division', async () => {
      const h = harness();
      const { organizationId, actor, nox, entry } = await start(h);
      const archived = await team(h.services, actor, 'OLD');
      await executeCommand(h.services, actor, archiveTeam, { teamId: archived });
      const other = await team(h.services, actor, 'DV2', ['div2']);
      const against = (teamId: string) =>
        executeCommand(h.services, actor, scheduleMatch, {
          editionId: LEAGUE_ID,
          version: 1,
          ...entry,
          teamIds: [nox, teamId],
        });

      await expect(against(nox)).rejects.toMatchObject({ reason: 'conflict' });
      await expect(against(UNKNOWN_ID)).rejects.toMatchObject({ reason: 'not_found' });
      await expect(against(archived)).rejects.toMatchObject({ reason: 'conflict' });
      await expect(against(other)).rejects.toMatchObject({ reason: 'conflict' });
      expect(await h.scheduledMatches(organizationId)).toEqual([]);
    });

    it('dans une saison clôturée, on ne saisit ni ne corrige, mais on supprime', async () => {
      const h = harness();
      const { organizationId, actor, entry } = await start(h);
      const { scheduledMatchId } = await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...entry,
      });
      await executeCommand(h.services, actor, closeSeason, { seasonId: SEASON_ID });
      const target = { editionId: LEAGUE_ID, version: 2 };

      await expect(
        executeCommand(h.services, actor, scheduleMatch, { ...target, ...entry }),
      ).rejects.toMatchObject({ reason: 'season_closed' });
      await expect(
        executeCommand(h.services, actor, correctScheduledMatch, {
          ...target,
          scheduledMatchId,
          ...entry,
        }),
      ).rejects.toMatchObject({ reason: 'season_closed' });
      await executeCommand(h.services, actor, deleteScheduledMatch, {
        ...target,
        scheduledMatchId,
      });
      expect(await h.scheduledMatches(organizationId)).toEqual([]);
    });

    it('un admin corrige un match à venir ; l’instant de sa saisie reste', async () => {
      const h = harness();
      const { organizationId, actor, nox, ion, entry } = await start(h);
      const { scheduledMatchId } = await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...entry,
      });

      const outcome = await executeCommand(
        at(h.services, '2026-12-01T10:00:00.000Z'),
        actor,
        correctScheduledMatch,
        {
          editionId: LEAGUE_ID,
          scheduledMatchId,
          version: 2,
          matchday: 4,
          teamIds: [ion, nox],
          date: '2027-07-02',
          time: '20:30',
        },
      );

      expect(outcome).toEqual({ editionId: LEAGUE_ID, scheduledMatchId, version: 3 });
      expect(await h.scheduledMatches(organizationId)).toEqual([
        {
          id: scheduledMatchId,
          editionId: LEAGUE_ID,
          matchday: 4,
          teamIds: [ion, nox],
          startsAt: '2027-07-02T18:30:00.000Z',
          enteredAt: NOW.toISOString(),
        },
      ]);
    });

    it('ne corrige ni ne supprime un match à venir d’une autre édition', async () => {
      const h = harness();
      const { organizationId, actor, entry } = await start(h);
      const { scheduledMatchId } = await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...entry,
      });
      const other = await executeCommand(h.services, actor, createEdition, {
        name: 'Autre ligue',
        subtitle: null,
        type: 'league_div1',
        date: '2026-11-01',
        location: null,
        url: null,
        description: null,
        seasonId: SEASON_ID,
        prestige: 'normal',
        capacity: null,
        bannerPattern: null,
        streamed: false,
        arrakisWon: null,
        participantIds: [],
      });
      const target = { editionId: other.editionId, version: 1, scheduledMatchId };

      await expect(
        executeCommand(h.services, actor, correctScheduledMatch, { ...target, ...entry }),
      ).rejects.toMatchObject({ reason: 'not_found' });
      await expect(
        executeCommand(h.services, actor, deleteScheduledMatch, target),
      ).rejects.toMatchObject({ reason: 'not_found' });
      expect(await h.scheduledMatches(organizationId)).toHaveLength(1);
    });

    it('un match publié joue le match à venir ; un brouillon, non', async () => {
      const h = harness();
      const { organizationId, actor, ids, entry } = await start(h);
      const { scheduledMatchId } = await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...entry,
      });
      const { matchId } = await executeCommand(h.services, actor, recordMatch, {
        editionId: LEAGUE_ID,
        version: 2,
        ...matchEntry(ids),
        teams: ['ION', 'Équipe NOX'],
      });
      expect(await h.scheduledMatchResults(organizationId)).toEqual([]);

      await executeCommand(h.services, actor, publishEdition, { editionId: LEAGUE_ID, version: 3 });

      expect(await h.scheduledMatchResults(organizationId)).toEqual([
        { matchId, scheduledMatchId },
      ]);
    });

    it('le match retour, saisi après l’aller joué, reste à venir', async () => {
      const h = harness();
      const started = await start(h);
      const { organizationId, actor, entry } = started;
      const schedule = (services: CommandServices, version: number, date: string) =>
        executeCommand(services, actor, scheduleMatch, {
          editionId: LEAGUE_ID,
          version,
          ...entry,
          date,
        });
      const first = await schedule(h.services, 1, '2026-11-24');
      const matchId = await play(h, started, 2, '2026-11-24T22:00:00.000Z');

      await schedule(at(h.services, '2026-12-01T10:00:00.000Z'), 4, '2027-01-15');

      expect(await h.scheduledMatches(organizationId)).toHaveLength(2);
      expect(await h.scheduledMatchResults(organizationId)).toEqual([
        { matchId, scheduledMatchId: first.scheduledMatchId },
      ]);
    });

    it('le match publié supprimé, le match à venir n’est plus joué', async () => {
      const h = harness();
      const started = await start(h);
      const { organizationId, actor, entry } = started;
      await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...entry,
      });
      const matchId = await play(h, started, 2);
      expect(await h.scheduledMatchResults(organizationId)).toHaveLength(1);

      await executeCommand(h.services, actor, deleteMatch, {
        editionId: LEAGUE_ID,
        version: 4,
        matchId,
      });

      expect(await h.scheduledMatchResults(organizationId)).toEqual([]);
      expect(await h.scheduledMatches(organizationId)).toHaveLength(1);
    });

    it('un match à venir déjà joué se corrige, mais ne se supprime pas', async () => {
      const h = harness();
      const started = await start(h);
      const { organizationId, actor, entry } = started;
      const { scheduledMatchId } = await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...entry,
      });
      const matchId = await play(h, started, 2);
      const target = { editionId: LEAGUE_ID, scheduledMatchId };

      await expect(
        executeCommand(h.services, actor, deleteScheduledMatch, { ...target, version: 4 }),
      ).rejects.toMatchObject({ reason: 'conflict' });
      await executeCommand(h.services, actor, correctScheduledMatch, {
        ...target,
        version: 4,
        ...entry,
        matchday: 5,
      });

      expect((await h.scheduledMatches(organizationId))[0]?.matchday).toBe(5);
      expect(await h.scheduledMatchResults(organizationId)).toEqual([
        { matchId, scheduledMatchId },
      ]);
    });

    it('un admin annule un match à venir, puis revient en arrière', async () => {
      const h = harness();
      const { organizationId, actor, entry } = await start(h);
      const { scheduledMatchId } = await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...entry,
      });
      const [before] = await h.scheduledMatches(organizationId);
      const target = { editionId: LEAGUE_ID, scheduledMatchId };

      const outcome = await executeCommand(h.services, actor, ruleScheduledMatch, {
        ...target,
        version: 2,
        ruling: { kind: 'cancelled' },
      });

      expect(outcome).toEqual({ ...target, version: 3 });
      expect(await h.scheduledMatches(organizationId)).toEqual([
        { ...before, ruling: { kind: 'cancelled' } },
      ]);

      await executeCommand(h.services, actor, ruleScheduledMatch, {
        ...target,
        version: 3,
        ruling: null,
      });

      expect(await h.scheduledMatches(organizationId)).toEqual([before]);
    });

    it('un forfait nomme une des deux équipes', async () => {
      const h = harness();
      const { organizationId, actor, nox, target } = await startRuled(h, () => ({
        kind: 'cancelled',
      }));
      const other = await team(h.services, actor, 'ARK');
      const forfeit = (teamId: string) =>
        executeCommand(h.services, actor, ruleScheduledMatch, {
          ...target,
          version: 3,
          ruling: { kind: 'forfeit', teamId },
        });

      await expect(forfeit(other)).rejects.toMatchObject({ reason: 'conflict' });
      await forfeit(nox);

      expect((await h.scheduledMatches(organizationId))[0]?.ruling).toEqual({
        kind: 'forfeit',
        teamId: nox,
      });
    });

    it('une équipe archivée depuis la saisie peut être forfait', async () => {
      const h = harness();
      const { organizationId, actor, nox, entry } = await start(h);
      const { scheduledMatchId } = await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...entry,
      });
      await executeCommand(h.services, actor, archiveTeam, { teamId: nox });
      const ruling = { kind: 'forfeit', teamId: nox } as const;

      await executeCommand(h.services, actor, ruleScheduledMatch, {
        editionId: LEAGUE_ID,
        version: 2,
        scheduledMatchId,
        ruling,
      });

      expect((await h.scheduledMatches(organizationId))[0]?.ruling).toEqual(ruling);
    });

    it('un forfait ne change aucune note', async () => {
      const h = harness();
      const { organizationId, actor, nox, target } = await startRuled(h, () => ({
        kind: 'cancelled',
      }));
      const before = await h.seasonRatings(organizationId, SEASON_ID);

      await executeCommand(h.services, actor, ruleScheduledMatch, {
        ...target,
        version: 3,
        ruling: { kind: 'forfeit', teamId: nox },
      });

      expect(before.size).toBeGreaterThan(0);
      expect(await h.seasonRatings(organizationId, SEASON_ID)).toEqual(before);
    });

    it('un match à venir annulé ne se corrige plus', async () => {
      const h = harness();
      const { actor, entry, target } = await startRuled(h, () => ({ kind: 'cancelled' }));

      await expect(
        executeCommand(h.services, actor, correctScheduledMatch, {
          ...target,
          version: 3,
          ...entry,
          matchday: 5,
        }),
      ).rejects.toMatchObject({ reason: 'conflict' });
    });

    it('un match à venir annulé se supprime', async () => {
      const h = harness();
      const { organizationId, actor, target } = await startRuled(h, () => ({ kind: 'cancelled' }));

      await executeCommand(h.services, actor, deleteScheduledMatch, { ...target, version: 3 });

      expect(await h.scheduledMatches(organizationId)).toEqual([]);
    });

    it('un match publié ne joue pas un match annulé ; il le joue dès qu’on revient en arrière', async () => {
      const h = harness();
      const started = await start(h);
      const { organizationId, actor, entry } = started;
      const { scheduledMatchId } = await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...entry,
      });
      const target = { editionId: LEAGUE_ID, scheduledMatchId };
      await executeCommand(h.services, actor, ruleScheduledMatch, {
        ...target,
        version: 2,
        ruling: { kind: 'cancelled' },
      });
      const matchId = await play(h, started, 3);
      expect(await h.scheduledMatchResults(organizationId)).toEqual([]);

      await executeCommand(h.services, actor, ruleScheduledMatch, {
        ...target,
        version: 5,
        ruling: null,
      });

      expect(await h.scheduledMatchResults(organizationId)).toEqual([
        { matchId, scheduledMatchId },
      ]);
    });

    it('l’aller perdu par forfait après coup, le match publié joue le retour', async () => {
      const h = harness();
      const started = await start(h);
      const { organizationId, actor, nox, entry } = started;
      const schedule = async (version: number, matchday: number, date: string) =>
        (
          await executeCommand(h.services, actor, scheduleMatch, {
            editionId: LEAGUE_ID,
            version,
            ...entry,
            matchday,
            date,
          })
        ).scheduledMatchId;
      const first = await schedule(1, 1, '2026-12-04');
      const second = await schedule(2, 4, '2026-12-18');
      const matchId = await play(h, started, 3, '2026-12-18T22:00:00.000Z');
      expect(await h.scheduledMatchResults(organizationId)).toEqual([
        { matchId, scheduledMatchId: first },
      ]);

      await executeCommand(h.services, actor, ruleScheduledMatch, {
        editionId: LEAGUE_ID,
        version: 5,
        scheduledMatchId: first,
        ruling: { kind: 'forfeit', teamId: nox },
      });

      expect(await h.scheduledMatchResults(organizationId)).toEqual([
        { matchId, scheduledMatchId: second },
      ]);
    });

    it('un forfait jamais annoncé, saisi après coup, se détache du match publié', async () => {
      const h = harness();
      const started = await start(h);
      const { organizationId, actor, nox, entry } = started;
      const matchId = await play(h, started, 1, '2026-12-18T22:00:00.000Z');
      const { scheduledMatchId } = await executeCommand(
        at(h.services, '2026-12-19T10:00:00.000Z'),
        actor,
        scheduleMatch,
        { editionId: LEAGUE_ID, version: 3, ...entry, matchday: 1, date: '2026-12-04' },
      );
      expect(await h.scheduledMatchResults(organizationId)).toEqual([
        { matchId, scheduledMatchId },
      ]);
      const ruling = { kind: 'forfeit', teamId: nox } as const;

      await executeCommand(h.services, actor, ruleScheduledMatch, {
        editionId: LEAGUE_ID,
        version: 4,
        scheduledMatchId,
        ruling,
      });

      expect(await h.scheduledMatchResults(organizationId)).toEqual([]);
      expect((await h.scheduledMatches(organizationId))[0]?.ruling).toEqual(ruling);
    });

    it('ne tranche ni sans être admin, ni sur une version périmée, ni un match inconnu', async () => {
      const h = harness();
      const { organizationId, actor, memberId, entry } = await start(h);
      const { scheduledMatchId } = await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...entry,
      });
      const input = {
        editionId: LEAGUE_ID,
        version: 2,
        scheduledMatchId,
        ruling: { kind: 'cancelled' },
      } as const;
      const rule = (by: Actor, change: { readonly version?: number }) =>
        executeCommand(h.services, by, ruleScheduledMatch, { ...input, ...change });

      await expect(rule({ userId: memberId, organizationId }, {})).rejects.toMatchObject({
        reason: 'forbidden',
      });
      await expect(rule(actor, { version: 1 })).rejects.toMatchObject({ reason: 'stale_version' });
      await expect(
        executeCommand(h.services, actor, ruleScheduledMatch, {
          ...input,
          scheduledMatchId: UNKNOWN_ID,
        }),
      ).rejects.toMatchObject({ reason: 'not_found' });
      expect((await h.scheduledMatches(organizationId))[0]).not.toHaveProperty('ruling');
    });

    it('dans une saison clôturée, on ne tranche pas et on ne revient pas en arrière', async () => {
      const h = harness();
      const { organizationId, actor, nox, target } = await startRuled(h, () => ({
        kind: 'cancelled',
      }));
      await executeCommand(h.services, actor, closeSeason, { seasonId: SEASON_ID });

      for (const ruling of [null, { kind: 'forfeit', teamId: nox } as const]) {
        await expect(
          executeCommand(h.services, actor, ruleScheduledMatch, { ...target, version: 3, ruling }),
        ).rejects.toMatchObject({ reason: 'season_closed' });
      }
      expect((await h.scheduledMatches(organizationId))[0]?.ruling).toEqual({ kind: 'cancelled' });
    });

    it('dans une saison clôturée, un match annulé se supprime', async () => {
      const h = harness();
      const { organizationId, actor, target } = await startRuled(h, () => ({ kind: 'cancelled' }));
      await executeCommand(h.services, actor, closeSeason, { seasonId: SEASON_ID });

      await executeCommand(h.services, actor, deleteScheduledMatch, { ...target, version: 3 });

      expect(await h.scheduledMatches(organizationId)).toEqual([]);
    });

    it('dans une saison clôturée, un forfait ne se supprime pas', async () => {
      const h = harness();
      const { organizationId, actor, target } = await startRuled(h, ({ nox }) => ({
        kind: 'forfeit',
        teamId: nox,
      }));
      await executeCommand(h.services, actor, closeSeason, { seasonId: SEASON_ID });

      await expect(
        executeCommand(h.services, actor, deleteScheduledMatch, { ...target, version: 3 }),
      ).rejects.toMatchObject({ reason: 'season_closed' });
      expect(await h.scheduledMatches(organizationId)).toHaveLength(1);
    });

    it('une ligue sans publication garde ses matchs à venir : ceux de la v1 n’en jouent aucun', async () => {
      const h = harness();
      const { organizationId, actor, entry } = await start(h);
      const ark = await team(h.services, actor, 'ARK');
      const vnt = await team(h.services, actor, 'VNT');

      await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...entry,
        teamIds: [ark, vnt],
      });

      expect(await h.publishedMatchIds(organizationId)).toEqual([MATCH_ID]);
      expect(await h.scheduledMatchResults(organizationId)).toEqual([]);
    });
  });
}
