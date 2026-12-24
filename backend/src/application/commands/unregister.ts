import { CommandRejected, type Command } from '../command.ts';
import { openEdition, ownDiscordAccount } from '../registration-checks.ts';

export interface UnregisterInput {
  readonly editionId: string;
}

export interface UnregisterOutcome {
  readonly editionId: string;
}

/** Annuler sa propre inscription à une édition à venir : la place se libère (cas d'usage J3, ADR 0054). */
export const unregister: Command<UnregisterInput, UnregisterOutcome> = {
  name: 'unregister',
  openToMembers: true,
  leavesProjections: true,
  async run(repositories, context, { editionId }) {
    const { organizationId } = context;
    const { registrations } = repositories;
    await openEdition(repositories, context, editionId);
    const { id } = await ownDiscordAccount(repositories, context);
    if (!(await registrations.isRegistered(organizationId, editionId, id))) {
      throw new CommandRejected('already_done', 'Vous n’êtes pas inscrit à cette édition.');
    }
    await registrations.remove(organizationId, editionId, id);
    return { editionId };
  },
};
