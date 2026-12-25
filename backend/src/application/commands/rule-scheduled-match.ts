import type { ScheduledMatchRuling } from '../../domain/index.ts';
import { CommandRejected, type Command } from '../command.ts';
import {
  findScheduledMatch,
  leagueTakingMatches,
  type ScheduledMatchAtVersion,
} from '../scheduled-matches.ts';

export interface RuleScheduledMatchInput extends ScheduledMatchAtVersion {
  /** Null : on revient en arrière, le match est de nouveau à jouer. */
  readonly ruling: ScheduledMatchRuling | null;
}

/** `version` est la nouvelle. */
export type RuleScheduledMatchOutcome = ScheduledMatchAtVersion;

/**
 * Tranche un match à venir (glossaire, ADR 0064) : annulé, perdu par forfait, ou de nouveau à
 * jouer. Une équipe archivée depuis la saisie peut être forfait : c'est souvent la raison.
 * « Joué » est déduit, et parfois à tort : un match joué se tranche aussi, et le recalcul qui
 * suit rend le match publié au suivant qui convient, ou à aucun.
 */
export const ruleScheduledMatch: Command<RuleScheduledMatchInput, RuleScheduledMatchOutcome> = {
  name: 'ruleScheduledMatch',
  async run(repositories, { organizationId }, input) {
    const { editionId, scheduledMatchId, version, ruling } = input;
    await leagueTakingMatches(repositories, organizationId, editionId, version);
    const { teamIds } = await findScheduledMatch(repositories, organizationId, input);
    if (ruling?.kind === 'forfeit' && !teamIds.includes(ruling.teamId)) {
      throw new CommandRejected('conflict', 'L’équipe forfait doit être une des deux équipes.');
    }
    const newVersion = await repositories.scheduledMatches.rule(
      organizationId,
      editionId,
      scheduledMatchId,
      ruling,
      version,
    );
    return { editionId, scheduledMatchId, version: newVersion };
  },
};
