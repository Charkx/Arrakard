import { describe, expect, it } from 'vitest';
import {
  closeSeason,
  correctMatch,
  correctSeries,
  deleteMatch,
  executeCommand,
  importEdition,
  publishEdition,
  recordMatch,
  type CorrectMatchInput,
  type SeriesChoice,
} from '#application/index.ts';
import type { MatchEntry } from '#domain/index.ts';
import type { CommandHarness } from './command-harness.ts';
import { LEAGUE_ID, MATCH_ID, OFF_SEASON_ID, SEASON_ID } from './fixture.ts';
import { matchEntry, startWithPlayers } from './match-entry.ts';
import { sheetMatch } from './sheet-rows.ts';

const UNKNOWN_ID = '00000000-0000-4000-8000-00000000ffff';
/** Une série de la phase de ligue, en BO3. */
const DAY_4 = { kind: 'new', round: null, matchday: 4 } as const;
const GRAND_FINAL = { kind: 'new', round: 'grandFinal', matchday: null } as const;
const NO_DECISION = { names: {}, unknownTeams: {}, transfers: {} };

/** Une organisation d'essai, et des raccourcis pour jouer des manches sans suivre la version. */
async function start(h: CommandHarness) {
  const { organizationId, actor, ids } = await startWithPlayers(h);
  const versionOf = async (editionId: string) =>
    (await h.edition(organizationId, editionId))?.version ?? 0;
  const record = async (
    series: SeriesChoice | undefined,
    change: Partial<MatchEntry> = {},
    editionId = LEAGUE_ID,
  ) =>
    executeCommand(h.services, actor, recordMatch, {
      editionId,
      version: await versionOf(editionId),
      ...matchEntry(ids),
      ...change,
      series,
    });
  const correct = async (
    matchId: string,
    change: Partial<MatchEntry> & Pick<CorrectMatchInput, 'series'> = {},
    editionId = LEAGUE_ID,
  ) =>
    executeCommand(h.services, actor, correctMatch, {
      editionId,
      version: await versionOf(editionId),
      matchId,
      ...matchEntry(ids),
      ...change,
    });
  const seriesOf = async (matchId: string) =>
    (await h.recordedMatch(organizationId, matchId))?.series;
  /** Une série et ses manches, gagnées par ces côtés dans l'ordre ; A est Noxus, B est Ionia. */
  const play = async (choice: SeriesChoice, winners: string, editionId = LEAGUE_ID) => {
    const matchIds: string[] = [];
    let series: SeriesChoice = choice;
    for (const winner of winners as Iterable<'A' | 'B'>) {
      const { matchId, seriesId } = await record(series, { winner }, editionId);
      matchIds.push(matchId);
      series = { kind: 'existing', seriesId: seriesId ?? '' };
    }
    if (series.kind === 'new') throw new Error('Aucune manche jouée.');
    return { seriesId: series.seriesId, series, matchIds };
  };
  return { organizationId, actor, ids, versionOf, record, correct, seriesOf, play };
}

/**
 * Les séries (ADR 0074) dans les commandes qui écrivent des matchs, contre chaque
 * implémentation des ports. `LEAGUE_ID` est une ligue avec un match sans série, `MATCH_ID` ;
 * `OFF_SEASON_ID` est une In House sans match.
 */
export function describeSeriesContract(name: string, harness: () => CommandHarness): void {
  describe(`les séries : ${name}`, () => {
    describe('à la saisie', () => {
      it('la première manche ouvre la série, au format de son tour ; la suivante la rejoint', async () => {
        const { seriesOf, play } = await start(harness());

        const { seriesId, matchIds } = await play(DAY_4, 'BA');

        const series = { id: seriesId, round: null, matchday: 4, bestOf: 3 };
        expect(await Promise.all(matchIds.map(seriesOf))).toEqual([series, series]);
      });

      it('l’admin choisit un autre format que celui du tour', async () => {
        const { record, seriesOf } = await start(harness());

        const { matchId } = await record({ ...DAY_4, bestOf: 5 });

        expect(await seriesOf(matchId)).toMatchObject({ bestOf: 5 });
      });

      it('un match saisi sans série n’en a aucune', async () => {
        const { record, seriesOf } = await start(harness());

        const { matchId, seriesId } = await record(undefined);

        expect(seriesId).toBeNull();
        expect(await seriesOf(matchId)).toBeNull();
      });

      it('une manche de la grande finale est marquée finale', async () => {
        const h = harness();
        const { organizationId, record } = await start(h);

        const { matchId } = await record(GRAND_FINAL);

        expect(await h.recordedMatch(organizationId, matchId)).toMatchObject({
          isFinal: true,
          series: { round: 'grandFinal', bestOf: 5 },
        });
      });

      it('refuse une manche de trop, et rien n’est écrit', async () => {
        const { record, play, versionOf } = await start(harness());
        const { series } = await play(DAY_4, 'BB');
        const version = await versionOf(LEAGUE_ID);

        await expect(record(series)).rejects.toMatchObject({
          reason: 'conflict',
          message: expect.stringContaining(
            'La série Noxus – Ionia (BO3) est déjà gagnée 2–0',
          ) as string,
        });
        expect(await versionOf(LEAGUE_ID)).toBe(version);
      });

      it('refuse une manche entre deux autres équipes', async () => {
        const { record, play } = await start(harness());
        const { series } = await play(DAY_4, 'B');

        await expect(record(series, { teams: ['Noxus', 'Demacia'] })).rejects.toMatchObject({
          reason: 'conflict',
          message: expect.stringContaining('Noxus – Demacia') as string,
        });
      });

      it('refuse une manche de plus dans une finale déjà gagnée, même saisie sans série', async () => {
        const { record } = await start(harness());
        for (let i = 0; i < 3; i += 1) await record(undefined, { isFinal: true }, OFF_SEASON_ID);

        await expect(record(undefined, { isFinal: true }, OFF_SEASON_ID)).rejects.toMatchObject({
          reason: 'conflict',
          message: expect.stringContaining('manche de trop') as string,
        });
      });

      it('refuse une série inconnue', async () => {
        const { record } = await start(harness());

        await expect(record({ kind: 'existing', seriesId: UNKNOWN_ID })).rejects.toMatchObject({
          reason: 'not_found',
        });
      });

      it('refuse une deuxième grande finale', async () => {
        const { record } = await start(harness());
        await record(GRAND_FINAL);

        await expect(record(GRAND_FINAL)).rejects.toMatchObject({
          reason: 'conflict',
          message: expect.stringContaining('déjà une grande finale') as string,
        });
      });

      it('une journée n’existe qu’en ligue, et hors de la phase finale', async () => {
        const { record } = await start(harness());

        await expect(record(DAY_4, {}, OFF_SEASON_ID)).rejects.toMatchObject({
          reason: 'conflict',
          message: 'Seule une ligue a des journées.',
        });
        await expect(
          record({ kind: 'new', round: 'winnerSemifinal', matchday: 4 }),
        ).rejects.toMatchObject({
          reason: 'conflict',
          message: 'Une série de la phase finale n’a pas de journée.',
        });
      });

      it('refuse une case « Finale » qui contredit le tour de la série', async () => {
        const { record } = await start(harness());

        await expect(record(DAY_4, { isFinal: true })).rejects.toMatchObject({
          reason: 'conflict',
        });
        await expect(record(GRAND_FINAL, { isFinal: false })).rejects.toMatchObject({
          reason: 'conflict',
        });
      });
    });

    describe('à la correction d’un match', () => {
      it('il garde sa série si la correction n’en dit rien', async () => {
        const { correct, play, seriesOf } = await start(harness());
        const { seriesId, matchIds } = await play(DAY_4, 'BA');

        await correct(matchIds[0] ?? '', { durationSeconds: 2000 });

        expect(await seriesOf(matchIds[0] ?? '')).toMatchObject({ id: seriesId });
      });

      it('un ancien match, sans série, en rejoint une', async () => {
        const { correct, play, seriesOf } = await start(harness());
        const { seriesId, series } = await play(DAY_4, 'B');

        await correct(MATCH_ID, { series });

        expect(await seriesOf(MATCH_ID)).toMatchObject({ id: seriesId });
      });

      it('refuse un vainqueur corrigé qui rend la dernière manche de trop', async () => {
        const { correct, play } = await start(harness());
        const { matchIds } = await play(DAY_4, 'ABA');

        await expect(correct(matchIds[1] ?? '', { winner: 'A' })).rejects.toMatchObject({
          reason: 'conflict',
          message: expect.stringContaining('Supprimez d’abord la manche de trop') as string,
        });
      });

      it('il sort de la grande finale sans en rejoindre une autre, et n’est plus la finale', async () => {
        const h = harness();
        const { organizationId, correct, play, seriesOf } = await start(h);
        const { seriesId, matchIds } = await play(GRAND_FINAL, 'AB');
        const [first = '', second = ''] = matchIds;

        // Même si la feuille envoyée dit encore « finale » : c'est le serveur qui le déduit.
        await correct(second, { series: { kind: 'none' }, isFinal: true });

        expect(await h.recordedMatch(organizationId, second)).toMatchObject({
          isFinal: false,
          series: null,
        });
        expect(await seriesOf(first)).toMatchObject({ id: seriesId });
      });

      it('la série quittée par sa dernière manche disparaît', async () => {
        const { correct, record, play } = await start(harness());
        const { series, matchIds } = await play(DAY_4, 'B');

        await correct(matchIds[0] ?? '', { series: { kind: 'new', round: null, matchday: 5 } });

        await expect(record(series)).rejects.toMatchObject({ reason: 'not_found' });
      });
    });

    it('supprimer la dernière manche d’une série la supprime aussi', async () => {
      const h = harness();
      const { actor, record, play, versionOf } = await start(h);
      const { series, matchIds } = await play(DAY_4, 'B');

      await executeCommand(h.services, actor, deleteMatch, {
        editionId: LEAGUE_ID,
        version: await versionOf(LEAGUE_ID),
        matchId: matchIds[0] ?? '',
      });

      await expect(record(series)).rejects.toMatchObject({ reason: 'not_found' });
    });

    describe('corriger une série', () => {
      it('change sa journée et son format, pour toutes ses manches, même en saison clôturée', async () => {
        const h = harness();
        const { actor, play, seriesOf, versionOf } = await start(h);
        const { seriesId, matchIds } = await play(DAY_4, 'BB');
        await executeCommand(h.services, actor, publishEdition, {
          editionId: LEAGUE_ID,
          version: await versionOf(LEAGUE_ID),
        });
        await executeCommand(h.services, actor, closeSeason, { seasonId: SEASON_ID });
        const version = await versionOf(LEAGUE_ID);

        const outcome = await executeCommand(h.services, actor, correctSeries, {
          editionId: LEAGUE_ID,
          version,
          seriesId,
          round: null,
          matchday: 5,
          bestOf: 5,
        });

        expect(outcome).toEqual({ editionId: LEAGUE_ID, seriesId, version: version + 1 });
        const series = { id: seriesId, round: null, matchday: 5, bestOf: 5 };
        expect(await Promise.all(matchIds.map(seriesOf))).toEqual([series, series]);
      });

      it('en faire la grande finale marque ses manches, et l’en retirer les démarque', async () => {
        const h = harness();
        const { organizationId, actor, play, versionOf } = await start(h);
        const { seriesId, matchIds } = await play(DAY_4, 'BB');
        const change = async (round: 'grandFinal' | 'winnerFinal') => {
          await executeCommand(h.services, actor, correctSeries, {
            editionId: LEAGUE_ID,
            version: await versionOf(LEAGUE_ID),
            seriesId,
            round,
            matchday: null,
          });
          const matches = matchIds.map((id) => h.recordedMatch(organizationId, id));
          return (await Promise.all(matches)).map((m) => m?.isFinal);
        };

        expect(await change('grandFinal')).toEqual([true, true]);
        expect(await change('winnerFinal')).toEqual([false, false]);
      });

      it('refuse un format trop court pour les manches jouées', async () => {
        const h = harness();
        const { actor, play, versionOf } = await start(h);
        const { seriesId } = await play(DAY_4, 'BB');

        await expect(
          executeCommand(h.services, actor, correctSeries, {
            editionId: LEAGUE_ID,
            version: await versionOf(LEAGUE_ID),
            seriesId,
            round: null,
            matchday: 4,
            bestOf: 1,
          }),
        ).rejects.toMatchObject({
          reason: 'conflict',
          message: expect.stringContaining('(BO1) est déjà gagnée 1–0') as string,
        });
      });

      it('refuse d’en faire la grande finale si une autre affiche l’est déjà', async () => {
        const h = harness();
        const { actor, play, record, versionOf } = await start(h);
        await record(undefined, { isFinal: true, teams: ['Noxus', 'Demacia'] });
        const { seriesId } = await play(DAY_4, 'B');

        await expect(
          executeCommand(h.services, actor, correctSeries, {
            editionId: LEAGUE_ID,
            version: await versionOf(LEAGUE_ID),
            seriesId,
            round: 'grandFinal',
            matchday: null,
          }),
        ).rejects.toMatchObject({
          reason: 'conflict',
          message: expect.stringContaining('les deux mêmes équipes') as string,
        });
      });

      it('refuse une version périmée', async () => {
        const h = harness();
        const { actor, play, versionOf } = await start(h);
        const { seriesId } = await play(DAY_4, 'B');

        await expect(
          executeCommand(h.services, actor, correctSeries, {
            editionId: LEAGUE_ID,
            seriesId,
            round: null,
            matchday: 5,
            version: (await versionOf(LEAGUE_ID)) + 1,
          }),
        ).rejects.toMatchObject({ reason: 'stale_version' });
      });

      it('refuse une série inconnue', async () => {
        const h = harness();
        const { actor, versionOf } = await start(h);

        await expect(
          executeCommand(h.services, actor, correctSeries, {
            editionId: LEAGUE_ID,
            seriesId: UNKNOWN_ID,
            round: null,
            matchday: 5,
            version: await versionOf(LEAGUE_ID),
          }),
        ).rejects.toMatchObject({ reason: 'not_found' });
      });

      it('corriger une équipe de la grande finale est refusé, et le conseil donné mène au bout', async () => {
        const h = harness();
        const { actor, play, correct, seriesOf, versionOf } = await start(h);
        const { seriesId, matchIds } = await play(GRAND_FINAL, 'AA');
        const [first, second] = matchIds as [string, string];
        const teams = ['Noxus', 'Demacia'] as const;
        const toRound = async (id: string, round: 'loserFinal' | 'grandFinal') =>
          executeCommand(h.services, actor, correctSeries, {
            editionId: LEAGUE_ID,
            seriesId: id,
            round,
            matchday: null,
            version: await versionOf(LEAGUE_ID),
          });

        await expect(correct(first, { teams })).rejects.toMatchObject({
          reason: 'conflict',
          message: expect.stringContaining('Donnez un autre tour à la série') as string,
        });

        await toRound(seriesId, 'loserFinal');
        await correct(first, {
          teams,
          series: { kind: 'new', round: 'winnerSemifinal', matchday: null },
        });
        const opened = (await seriesOf(first))?.id ?? '';
        await correct(second, { teams, series: { kind: 'existing', seriesId: opened } });
        await toRound(opened, 'grandFinal');

        expect(await seriesOf(second)).toMatchObject({ id: opened, round: 'grandFinal' });
      });
    });

    describe('à l’import', () => {
      const importing = (h: CommandHarness, actor: { userId: string; organizationId: string }) =>
        function importSeries(count: number, matches: readonly number[]) {
          return executeCommand(h.services, actor, importEdition, {
            editionId: OFF_SEASON_ID,
            version: 1,
            rows: Array.from({ length: count }, (_, i) => sheetMatch(i + 1)).flat(),
            decisions: {
              ...NO_DECISION,
              series: [{ matches, round: 'winnerSemifinal', matchday: null, bestOf: 3 }],
            },
          });
        };

      it('réunit les matchs que l’admin désigne, et laisse les autres sans série', async () => {
        const h = harness();
        const { actor, seriesOf } = await start(h);

        const { matchIds } = await importing(h, actor)(3, [2, 3]);

        const [alone, first, second] = await Promise.all(matchIds.map(seriesOf));
        expect(alone).toBeNull();
        expect(first).toMatchObject({ round: 'winnerSemifinal', bestOf: 3 });
        expect(second).toEqual(first);
      });

      it('refuse une manche de trop, en citant son numéro dans le fichier', async () => {
        const h = harness();
        const { actor, versionOf } = await start(h);

        await expect(importing(h, actor)(3, [1, 2, 3])).rejects.toMatchObject({
          reason: 'conflict',
          message: expect.stringContaining('le match 3 est une manche de trop') as string,
        });
        expect(await versionOf(OFF_SEASON_ID)).toBe(1);
      });
    });
  });
}
