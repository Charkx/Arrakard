import type { Command } from '../command.ts';
import {
  checkedScheduledMatch,
  findScheduledMatch,
  type ScheduledMatchAtVersion,
  type ScheduledMatchEntry,
} from '../scheduled-matches.ts';

export type CorrectScheduledMatchInput = ScheduledMatchAtVersion & ScheduledMatchEntry;

/** `version` est la nouvelle. */
export type CorrectScheduledMatchOutcome = ScheduledMatchAtVersion;

/**
 * Corrige un match à venir, même déjà joué : le recalcul qui suit refait le rapprochement,
 * et le match publié prend la journée corrigée (ADR 0062).
 */
export const correctScheduledMatch: Command<
  CorrectScheduledMatchInput,
  CorrectScheduledMatchOutcome
> = {
  name: 'correctScheduledMatch',
  async run(repositories, { organizationId }, input) {
    const { editionId, scheduledMatchId, version, ...entry } = input;
    const match = await checkedScheduledMatch(
      repositories,
      organizationId,
      editionId,
      version,
      entry,
    );
    await findScheduledMatch(repositories, organizationId, input);
    const newVersion = await repositories.scheduledMatches.correct(
      organizationId,
      editionId,
      scheduledMatchId,
      match,
      version,
    );
    return { editionId, scheduledMatchId, version: newVersion };
  },
};
