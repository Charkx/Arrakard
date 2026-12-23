import type { MatchEntry } from '../../domain/index.ts';
import type { Command } from '../command.ts';
import { editionWithMatch, removeAbsentEventMvp } from '../match-changes.ts';
import { checkEntries, checkFinal } from '../match-recording.ts';

export interface CorrectMatchInput extends MatchEntry {
  readonly editionId: string;
  readonly matchId: string;
  readonly version: number;
}

export interface CorrectMatchOutcome {
  readonly editionId: string;
  readonly matchId: string;
  /** Le MVP de soirée n'a plus aucun match dans l'édition : il a perdu son titre. */
  readonly eventMvpRemoved: boolean;
  readonly version: number;
}

/**
 * Corrige un match entier, en brouillon ou publié, avec les règles de la saisie
 * (cas d'usage A2, ADR 0049). Il garde son numéro et sa publication ; publié,
 * les notes suivent aussitôt. Permis dans une saison clôturée.
 */
export const correctMatch: Command<CorrectMatchInput, CorrectMatchOutcome> = {
  name: 'correctMatch',
  async run(repositories, { organizationId }, { editionId, matchId, version, ...entry }) {
    const target = { editionId, matchId, version };
    const edition = await editionWithMatch(repositories, organizationId, target);
    await checkEntries(repositories, organizationId, [{ name: 'La feuille de match', entry }]);
    checkFinal(
      edition.finals.filter((final) => final.matchId !== matchId),
      [entry],
      ' Décochez « Finale » sur les autres manches, corrigez le nom partout, puis recochez.',
    );
    const newVersion = await repositories.editions.correctMatch(
      organizationId,
      editionId,
      matchId,
      entry,
      version,
    );
    const eventMvpRemoved = await removeAbsentEventMvp(
      repositories,
      organizationId,
      editionId,
      edition,
    );
    return { editionId, matchId, eventMvpRemoved, version: newVersion };
  },
};
