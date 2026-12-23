import type { Command } from '../command.ts';
import {
  editionWithMatch,
  removeAbsentEventMvp,
  type MatchAtVersion,
  type MatchChangeOutcome,
} from '../match-changes.ts';

export type DeleteMatchInput = MatchAtVersion;

export type DeleteMatchOutcome = MatchChangeOutcome;

/**
 * Supprime un match, en brouillon ou publié (ADR 0049). Les autres gardent leur
 * numéro, et sa publication reste. Après le dernier match de l'édition, le
 * fichier importé peut l'être de nouveau. Permis dans une saison clôturée.
 */
export const deleteMatch: Command<DeleteMatchInput, DeleteMatchOutcome> = {
  name: 'deleteMatch',
  async run(repositories, { organizationId }, input) {
    const { editionId, matchId, version } = input;
    const { editions } = repositories;
    const edition = await editionWithMatch(repositories, organizationId, input);
    const newVersion = await editions.deleteMatch(organizationId, editionId, matchId, version);
    if (edition.matchIds.length === 1) await editions.forgetImport(organizationId, editionId);
    const eventMvpRemoved = await removeAbsentEventMvp(
      repositories,
      organizationId,
      editionId,
      edition,
    );
    return { editionId, matchId, eventMvpRemoved, version: newVersion };
  },
};
