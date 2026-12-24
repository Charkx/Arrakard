import { teamColorProblem } from '../../domain/index.ts';
import { CommandRejected, type Command } from '../command.ts';

export interface ChangeTeamColorInput {
  readonly teamId: string;
  /** Sa nouvelle couleur (#rrggbb), ou null pour un écu neutre. */
  readonly color: string | null;
}

export type ChangeTeamColorOutcome = ChangeTeamColorInput;

/** Donne sa couleur à l'écu d'une équipe, ou la retire. */
export const changeTeamColor: Command<ChangeTeamColorInput, ChangeTeamColorOutcome> = {
  name: 'changeTeamColor',
  leavesProjections: true,
  async run({ teams }, { organizationId }, { teamId, color }) {
    const team = await teams.find(organizationId, teamId);
    if (!team) throw new CommandRejected('not_found', `Équipe ${teamId} introuvable.`);
    if (team.archived) throw new CommandRejected('conflict', 'Cette équipe est archivée.');
    if (color !== null && teamColorProblem(color) !== null) {
      throw new CommandRejected('conflict', 'Cette couleur ne se lit pas sur le fond du site.');
    }
    await teams.changeColor(organizationId, teamId, color);
    return { teamId, color };
  },
};
