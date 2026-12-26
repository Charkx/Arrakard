import { CommandRejected, type Command } from '../command.ts';

export interface RestoreTeamInput {
  readonly teamId: string;
}

export type RestoreTeamOutcome = RestoreTeamInput;

/**
 * Annule l'archivage d'une équipe : elle revient avec son historique, mais sans joueur. Ses
 * anciens passages restent terminés ; un joueur y revient par un transfert (ADR 0033).
 */
export const restoreTeam: Command<RestoreTeamInput, RestoreTeamOutcome> = {
  name: 'restoreTeam',
  async run({ teams }, { organizationId }, { teamId }) {
    const team = await teams.find(organizationId, teamId);
    if (!team) throw new CommandRejected('not_found', `Équipe ${teamId} introuvable.`);
    if (!team.archived) {
      throw new CommandRejected('already_done', 'Cette équipe n’est pas archivée.');
    }
    await teams.restore(organizationId, teamId);
    return { teamId };
  },
};
