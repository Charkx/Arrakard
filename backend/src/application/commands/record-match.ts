import type { MatchEntry } from '../../domain/index.ts';
import type { Command } from '../command.ts';
import { checkEntries, checkFinal, editionTakingMatches } from '../match-recording.ts';
import {
  checkSeries,
  chosenSeries,
  entryInSeries,
  gameOf,
  nextMatchNumber,
  openedSeriesId,
  type SeriesChoice,
} from '../series-recording.ts';

export interface RecordMatchInput extends MatchEntry {
  readonly editionId: string;
  readonly version: number;
  /** Sa série ; absente, le match n'en a pas (ADR 0074). */
  readonly series?: SeriesChoice | undefined;
}

export interface RecordMatchOutcome {
  readonly editionId: string;
  readonly matchId: string;
  readonly matchNumber: number;
  /** Sa série, pour y ajouter la manche suivante ; null s'il n'en a pas. */
  readonly seriesId: string | null;
  readonly version: number;
}

/**
 * Saisit un match à la main, quand il n'y a pas de fichier Excel (cas
 * d'usage A14, ADR 0037). Il est enregistré en brouillon : le public ne le voit
 * qu'après la publication (ADR 0012).
 */
export const recordMatch: Command<RecordMatchInput, RecordMatchOutcome> = {
  name: 'recordMatch',
  async run(repositories, { organizationId }, { editionId, version, series: choice, ...sheet }) {
    const edition = await editionTakingMatches(repositories, organizationId, editionId, version);
    const series = choice === undefined ? null : chosenSeries(edition, choice);
    const entry = entryInSeries(sheet, series);
    await checkEntries(repositories, organizationId, edition.type, [
      { name: 'La feuille de match', entry },
    ]);
    await checkFinal(repositories, organizationId, edition, [entry]);
    const added = { matchId: 'nouveau', matchNumber: nextMatchNumber(edition.games) };
    await checkSeries(repositories, organizationId, edition, [
      ...edition.games,
      gameOf(entry, added, series),
    ]);
    const seriesId = await openedSeriesId(repositories, organizationId, editionId, series);
    const recorded = await repositories.editions.recordDraftMatch(
      organizationId,
      editionId,
      entry,
      seriesId,
      version,
    );
    return { editionId, seriesId, ...recorded };
  },
};
