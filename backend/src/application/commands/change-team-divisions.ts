import type { Division } from '../../domain/index.ts';
import { CommandRejected, type Command } from '../command.ts';

export interface ChangeTeamDivisionsInput {
  readonly teamId: string;
  /** Toutes ses divisions désormais, peut-être aucune. */
  readonly divisions: readonly Division[];
}

export type ChangeTeamDivisionsOutcome = ChangeTeamDivisionsInput;

/** Change les divisions d'une équipe. Une ligue terminée garde les équipes qui y ont joué. */
export const changeTeamDivisions: Command<ChangeTeamDivisionsInput, ChangeTeamDivisionsOutcome> = {
  name: 'changeTeamDivisions',
  async run({ teams }, { organizationId }, { teamId, divisions }) {
    const team = await teams.find(organizationId, teamId);
    if (!team) throw new CommandRejected('not_found', `Équipe ${teamId} introuvable.`);
    if (team.archived) throw new CommandRejected('conflict', 'Cette équipe est archivée.');
    await teams.changeDivisions(organizationId, teamId, divisions);
    return { teamId, divisions };
  },
};
