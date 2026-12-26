import { describe, expect, it } from 'vitest';
import {
  archiveTeam,
  correctMatch,
  createEdition,
  createTeam,
  executeCommand,
  importEdition,
  publishEdition,
  recordMatch,
  renameTeam,
  scheduleMatch,
} from '#application/index.ts';
import type { CommandHarness } from './command-harness.ts';
import { LEAGUE_ID, MATCH_ID, OFF_SEASON_ID, SEASON_ID } from './fixture.ts';
import { matchEntry, startWithPlayers } from './match-entry.ts';
import { sheetMatch } from './sheet-rows.ts';

/** L'organisation d'essai, dix joueurs, et deux équipes : Noxus (NOX) et Ionia (ION). */
async function start(h: CommandHarness) {
  const started = await startWithPlayers(h);
  const create = async (tag: string, name: string) =>
    (
      await executeCommand(h.services, started.actor, createTeam, {
        tag,
        name,
        divisions: ['div1'],
      })
    ).teamId;
  return { ...started, nox: await create('NOX', 'Noxus'), ion: await create('ION', 'Ionia') };
}

/** Une manche de la finale, que Noxus gagne du côté A : une équipe par son tag, l'autre par son nom. */
const wonFinal = (ids: readonly string[]) =>
  ({ ...matchEntry(ids), teams: ['NOX', 'Ionia'], winner: 'A', isFinal: true }) as const;

/** Renommer une équipe (ADR 0068), contre chaque implémentation des ports. */
export function describeRenameTeamContract(name: string, harness: () => CommandHarness): void {
  describe(`renommer une équipe : ${name}`, () => {
    it('elle prend le nouveau tag et le nouveau nom, retient les anciens, et le journal le dit', async () => {
      const h = harness();
      const { organizationId, actor, nox } = await start(h);

      const outcome = await executeCommand(h.services, actor, renameTeam, {
        teamId: nox,
        tag: 'NOV',
        name: 'Nova',
      });

      expect(outcome).toEqual({
        teamId: nox,
        previousTag: 'NOX',
        previousName: 'Noxus',
        tag: 'NOV',
        name: 'Nova',
      });
      expect(await h.team(organizationId, nox)).toMatchObject({
        tag: 'NOV',
        name: 'Nova',
        divisions: ['div1'],
        formerTags: ['NOX'],
        formerNames: ['Noxus'],
      });
      expect((await h.commandLog(organizationId)).map(({ command }) => command)).toContain(
        'renameTeam',
      );
    });

    it('elle garde ses matchs, sans qu’ils soient réécrits ni qu’une note ne change', async () => {
      const h = harness();
      const { organizationId, actor, ids, nox, ion } = await start(h);
      const { scheduledMatchId } = await executeCommand(h.services, actor, scheduleMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        matchday: 3,
        teamIds: [nox, ion],
        date: '2026-11-20',
        time: '21:00',
      });
      const { matchId } = await executeCommand(h.services, actor, recordMatch, {
        editionId: LEAGUE_ID,
        version: 2,
        ...wonFinal(ids),
      });
      await executeCommand(h.services, actor, publishEdition, { editionId: LEAGUE_ID, version: 3 });
      const ratings = await h.seasonRatings(organizationId, SEASON_ID);
      const recorded = await h.recordedMatch(organizationId, matchId);

      await executeCommand(h.services, actor, renameTeam, {
        teamId: nox,
        tag: 'NOV',
        name: 'Nova',
      });

      expect(ratings.size).toBeGreaterThan(0);
      expect(await h.seasonRatings(organizationId, SEASON_ID)).toEqual(ratings);
      expect(await h.recordedMatch(organizationId, matchId)).toEqual(recorded);
      expect(await h.scheduledMatchResults(organizationId)).toEqual([
        { matchId, scheduledMatchId },
      ]);
      expect((await h.recaps(organizationId)).at(-1)?.winnerTeam).toBe('NOV');
    });

    it('la manche suivante d’une finale se saisit sous le nouveau tag', async () => {
      const h = harness();
      const { actor, ids, nox } = await start(h);
      await executeCommand(h.services, actor, recordMatch, {
        editionId: LEAGUE_ID,
        version: 1,
        ...wonFinal(ids),
      });
      await executeCommand(h.services, actor, renameTeam, {
        teamId: nox,
        tag: 'NOV',
        name: 'Nova',
      });

      await expect(
        executeCommand(h.services, actor, recordMatch, {
          editionId: LEAGUE_ID,
          version: 2,
          ...wonFinal(ids),
          teams: ['Ionia', 'NOV'],
        }),
      ).resolves.toMatchObject({ version: 3 });
    });

    it('en ligue, une feuille saisie ne l’oppose pas à elle-même, sous son ancien tag', async () => {
      const h = harness();
      const { actor, ids, nox } = await start(h);
      await executeCommand(h.services, actor, renameTeam, {
        teamId: nox,
        tag: 'NOV',
        name: 'Nova',
      });

      await expect(
        executeCommand(h.services, actor, recordMatch, {
          editionId: LEAGUE_ID,
          version: 1,
          ...matchEntry(ids),
          teams: ['NOX', 'NOV'],
        }),
      ).rejects.toMatchObject({
        reason: 'conflict',
        message: 'La feuille de match oppose une équipe à elle-même : « NOX » et « NOV ».',
      });
    });

    it('en ligue, une feuille corrigée non plus', async () => {
      const h = harness();
      const { actor, ids, nox } = await start(h);
      await executeCommand(h.services, actor, renameTeam, {
        teamId: nox,
        tag: 'NOV',
        name: 'Nova',
      });

      await expect(
        executeCommand(h.services, actor, correctMatch, {
          editionId: LEAGUE_ID,
          matchId: MATCH_ID,
          version: 1,
          ...matchEntry(ids),
          teams: ['NOV', 'noxus'],
        }),
      ).rejects.toMatchObject({ reason: 'conflict' });
    });

    it('un soir d’In House, deux équipes portent librement ses deux tags', async () => {
      const h = harness();
      const { actor, ids, nox } = await start(h);
      await executeCommand(h.services, actor, renameTeam, {
        teamId: nox,
        tag: 'NOV',
        name: 'Nova',
      });

      await expect(
        executeCommand(h.services, actor, recordMatch, {
          editionId: OFF_SEASON_ID,
          version: 1,
          ...matchEntry(ids),
          teams: ['NOX', 'NOV'],
        }),
      ).resolves.toMatchObject({ version: 2 });
    });

    it('un import qui emploie l’ancien tag ou l’ancien nom la reconnaît', async () => {
      const h = harness();
      const { organizationId, actor, nox } = await start(h);
      await executeCommand(h.services, actor, renameTeam, {
        teamId: nox,
        tag: 'NOV',
        name: 'Nova',
      });
      const { editionId } = await executeCommand(h.services, actor, createEdition, {
        name: 'Ligue D1, journée 3',
        type: 'league_div1',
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

      const outcome = await executeCommand(h.services, actor, importEdition, {
        editionId,
        version: 1,
        rows: [
          ...sheetMatch(1, { teams: ['NOX', 'ION'] }),
          ...sheetMatch(2, { teams: ['ION', 'Noxus'] }),
        ],
      });

      expect(outcome.createdTeamIds).toEqual([]);
      const matches = await Promise.all(
        outcome.matchIds.map((id) => h.recordedMatch(organizationId, id)),
      );
      expect(matches.map((m) => m?.performances.slice(0, 2).map((p) => p.team))).toEqual([
        ['NOV', 'ION'],
        ['ION', 'NOV'],
      ]);
      expect(matches.map((m) => m?.winnerTeam)).toEqual(['ION', 'NOV']);
    });

    it('un tag ou un nom qui désigne une autre équipe est refusé, avec le nom de celle-ci', async () => {
      const h = harness();
      const { organizationId, actor, nox, ion } = await start(h);
      const rename = (request: { tag?: string; name?: string }) =>
        executeCommand(h.services, actor, renameTeam, {
          teamId: ion,
          tag: 'ION',
          name: 'Ionia',
          ...request,
        });
      await executeCommand(h.services, actor, renameTeam, {
        teamId: nox,
        tag: 'NOV',
        name: 'Noxus',
      });

      await expect(rename({ tag: 'NOV' })).rejects.toMatchObject({
        reason: 'conflict',
        message: '« NOV » est déjà le tag de l’équipe NOV · Noxus.',
      });
      await expect(rename({ name: 'nox' })).rejects.toMatchObject({
        reason: 'conflict',
        message: '« nox » est déjà un ancien tag de l’équipe NOV · Noxus.',
      });
      expect(await h.team(organizationId, ion)).toMatchObject({ tag: 'ION', name: 'Ionia' });
    });

    it('une nouvelle équipe ne prend ni le nom, ni l’ancien nom d’une autre', async () => {
      const h = harness();
      const { actor, nox } = await start(h);
      await executeCommand(h.services, actor, renameTeam, {
        teamId: nox,
        tag: 'NOX',
        name: 'Nova',
      });

      for (const taken of ['Noxus', 'nova']) {
        await expect(
          executeCommand(h.services, actor, createTeam, { tag: 'NEW', name: taken, divisions: [] }),
        ).rejects.toMatchObject({ reason: 'conflict' });
      }
    });

    it('une équipe reprend son ancien nom', async () => {
      const h = harness();
      const { organizationId, actor, nox } = await start(h);

      for (const name of ['Nova', 'Noxus']) {
        await executeCommand(h.services, actor, renameTeam, { teamId: nox, tag: 'NOX', name });
      }

      expect(await h.team(organizationId, nox)).toMatchObject({
        name: 'Noxus',
        formerNames: ['Nova'],
      });
    });

    it('un renommage sans effet est refusé', async () => {
      const h = harness();
      const { actor, nox } = await start(h);

      await expect(
        executeCommand(h.services, actor, renameTeam, { teamId: nox, tag: 'NOX', name: 'Noxus' }),
      ).rejects.toMatchObject({ reason: 'already_done' });
    });

    it('une équipe archivée ne se renomme pas', async () => {
      const h = harness();
      const { actor, nox } = await start(h);
      await executeCommand(h.services, actor, archiveTeam, { teamId: nox });

      await expect(
        executeCommand(h.services, actor, renameTeam, { teamId: nox, tag: 'NOX', name: 'Nova' }),
      ).rejects.toMatchObject({ reason: 'conflict' });
    });

    it('un simple membre, ou l’admin d’une autre organisation, ne la renomme pas', async () => {
      const h = harness();
      const { organizationId, adminId, memberId, otherOrganizationId, otherAdminId } =
        await h.seed();
      const { teamId } = await executeCommand(
        h.services,
        { userId: adminId, organizationId },
        createTeam,
        { tag: 'NOX', name: 'Noxus', divisions: [] },
      );
      const member = { userId: memberId, organizationId };
      const other = { userId: otherAdminId, organizationId: otherOrganizationId };

      await expect(
        executeCommand(h.services, member, renameTeam, { teamId, tag: 'NOX', name: 'Nova' }),
      ).rejects.toMatchObject({ reason: 'forbidden' });
      await expect(
        executeCommand(h.services, other, renameTeam, { teamId, tag: 'NOX', name: 'Nova' }),
      ).rejects.toMatchObject({ reason: 'not_found' });
      expect((await h.team(organizationId, teamId))?.name).toBe('Noxus');
    });
  });
}
