import { planTeamRename } from '../../domain/index.ts';
import { CommandRejected, type Command } from '../command.ts';
import { teamTextTaken } from '../teams.ts';

export interface RenameTeamInput {
  readonly teamId: string;
  /** Absent : il ne change pas. */
  readonly tag?: string | undefined;
  readonly name?: string | undefined;
}

export interface RenameTeamOutcome {
  readonly teamId: string;
  readonly previousTag: string;
  readonly previousName: string;
  readonly tag: string;
  readonly name: string;
}

/**
 * Change le tag ou le nom d'une équipe (ADR 0068). Elle retient les anciens : ses matchs, qui les
 * portent, restent les siens. Le recalcul de la chaîne ne change aucune note, seulement le nom
 * dans les classements de soirée et les récaps.
 */
export const renameTeam: Command<RenameTeamInput, RenameTeamOutcome> = {
  name: 'renameTeam',
  async run({ teams }, { organizationId }, { teamId, ...request }) {
    const all = await teams.all(organizationId);
    const team = all.find(({ id }) => id === teamId);
    if (!team) throw new CommandRejected('not_found', `Équipe ${teamId} introuvable.`);
    if (team.archived) {
      throw new CommandRejected('conflict', 'Cette équipe est archivée : restaurez-la d’abord.');
    }
    const plan = planTeamRename(team, request, all);
    if (!plan.ok) {
      throw plan.reason === 'taken'
        ? teamTextTaken(plan.text, plan.by)
        : new CommandRejected('already_done', 'L’équipe porte déjà ce tag et ce nom.');
    }
    await teams.rename(organizationId, teamId, plan.identity);
    const { tag, name } = plan.identity;
    return { teamId, previousTag: team.tag, previousName: team.name, tag, name };
  },
};
