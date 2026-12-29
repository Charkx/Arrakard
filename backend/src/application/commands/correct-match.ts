import type { CorrectedSeriesChoice, MatchEntry } from '../../domain/index.ts';
import type { Command } from '../command.ts';
import {
  editionWithMatch,
  settleEventMvp,
  type MatchAtVersion,
  type MatchChangeOutcome,
} from '../match-changes.ts';
import { checkEntries, checkFinal } from '../match-recording.ts';
import {
  checkSeries,
  chosenSeries,
  entryInSeries,
  gameOf,
  openedSeriesId,
} from '../series-recording.ts';

export interface CorrectMatchInput extends MatchEntry, MatchAtVersion {
  /** Sa série ; absente, il garde la sienne, s'il en a une ; `none` l'en sort (ADR 0074). */
  readonly series?: CorrectedSeriesChoice | undefined;
}

export type CorrectMatchOutcome = MatchChangeOutcome;

const RENAME_ADVICE =
  'Décochez « Finale » sur les autres manches, corrigez le nom partout, puis recochez.';

/** Dans une série, la case suit le tour : on ne peut pas la décocher (ADR 0074). */
const RENAME_IN_SERIES_ADVICE =
  'Donnez un autre tour à la série, passez chaque manche corrigée dans une nouvelle série, puis choisissez « Grande finale » pour celle-ci.';

const EXTRA_GAME_ADVICE =
  'Supprimez d’abord la manche de trop, ou passez la série dans un format plus long.';

/**
 * Corrige un match entier, en brouillon ou publié, avec les règles de la saisie
 * (cas d'usage A2, ADR 0049). Il garde son numéro et sa publication ; publié,
 * les notes suivent aussitôt. Permis dans une saison clôturée.
 */
export const correctMatch: Command<CorrectMatchInput, CorrectMatchOutcome> = {
  name: 'correctMatch',
  async run(
    repositories,
    { organizationId },
    { editionId, matchId, version, series: choice, ...sheet },
  ) {
    const target = { editionId, matchId, version };
    const edition = await editionWithMatch(repositories, organizationId, target);
    const current = edition.games.find((game) => game.matchId === matchId);
    const series =
      choice === undefined
        ? (current?.series ?? null)
        : choice.kind === 'none'
          ? null
          : chosenSeries(edition, choice);
    // Sorti de sa série, il n'est plus d'aucun tour : ce n'est plus la finale (ADR 0074).
    const entry =
      choice?.kind === 'none' ? { ...sheet, isFinal: false } : entryInSeries(sheet, series);
    await checkEntries(repositories, organizationId, edition.type, [
      { name: 'La feuille de match', entry },
    ]);
    await checkFinal(
      repositories,
      organizationId,
      { type: edition.type, games: edition.games.filter((game) => game.matchId !== matchId) },
      [entry],
      // Le match était déjà une manche de la finale : c'est un nom d'équipe qu'on corrige.
      current?.isFinal === true
        ? current.series === null
          ? RENAME_ADVICE
          : RENAME_IN_SERIES_ADVICE
        : undefined,
    );
    await checkSeries(
      repositories,
      organizationId,
      edition,
      edition.games.map((game) => (game.matchId === matchId ? gameOf(entry, game, series) : game)),
      EXTRA_GAME_ADVICE,
    );
    const seriesId = await openedSeriesId(repositories, organizationId, editionId, series);
    const newVersion = await repositories.editions.correctMatch(
      organizationId,
      editionId,
      matchId,
      entry,
      seriesId,
      version,
    );
    const eventMvpRemoved = await settleEventMvp(repositories, organizationId, editionId, edition);
    return { editionId, matchId, eventMvpRemoved, version: newVersion };
  },
};
