import type { Command } from '../command.ts';
import {
  checkedScheduledMatch,
  type ScheduledMatchAtVersion,
  type ScheduledMatchEntry,
} from '../scheduled-matches.ts';

export interface ScheduleMatchInput extends ScheduledMatchEntry {
  readonly editionId: string;
  readonly version: number;
}

/** `version` est la nouvelle. */
export type ScheduleMatchOutcome = ScheduledMatchAtVersion;

/** Saisit un match à venir d'une ligue, public tout de suite (ADR 0062). */
export const scheduleMatch: Command<ScheduleMatchInput, ScheduleMatchOutcome> = {
  name: 'scheduleMatch',
  async run(repositories, { organizationId, now }, { editionId, version, ...entry }) {
    const match = await checkedScheduledMatch(
      repositories,
      organizationId,
      editionId,
      version,
      entry,
    );
    const added = await repositories.scheduledMatches.add(
      organizationId,
      editionId,
      match,
      now,
      version,
    );
    return { editionId, ...added };
  },
};
