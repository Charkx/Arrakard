import type { MatchEntry } from '../../domain/index.ts';
import type { Command } from '../command.ts';
import {
  editionWithMatch,
  settleEventMvp,
  type MatchAtVersion,
  type MatchChangeOutcome,
} from '../match-changes.ts';
import { checkEntries, checkFinal } from '../match-recording.ts';

export interface CorrectMatchInput extends MatchEntry, MatchAtVersion {}

export type CorrectMatchOutcome = MatchChangeOutcome;

const RENAME_ADVICE =
  'Décochez « Finale » sur les autres manches, corrigez le nom partout, puis recochez.';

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
    await checkEntries(repositories, organizationId, edition.type, [
      { name: 'La feuille de match', entry },
    ]);
    const otherFinals = edition.finals.filter((final) => final.matchId !== matchId);
    // Le match était déjà une manche de la finale : c'est un nom d'équipe qu'on corrige.
    const wasFinal = otherFinals.length < edition.finals.length;
    await checkFinal(
      repositories,
      organizationId,
      { type: edition.type, finals: otherFinals },
      [entry],
      wasFinal ? RENAME_ADVICE : undefined,
    );
    const newVersion = await repositories.editions.correctMatch(
      organizationId,
      editionId,
      matchId,
      entry,
      version,
    );
    const eventMvpRemoved = await settleEventMvp(repositories, organizationId, editionId, edition);
    return { editionId, matchId, eventMvpRemoved, version: newVersion };
  },
};
