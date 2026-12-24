import { CommandRejected, type Command } from '../command.ts';
import { requireRemovable } from '../registration-checks.ts';

export interface RemoveRegistrationInput {
  readonly editionId: string;
  readonly registrationId: string;
}

export interface RemoveRegistrationOutcome {
  readonly editionId: string;
}

/**
 * Un admin retire un inscrit, jusqu'aux premiers résultats publiés (cas d'usage
 * A9, ADR 0054). Rien n'est retenu contre le joueur : il peut se réinscrire.
 */
export const removeRegistration: Command<RemoveRegistrationInput, RemoveRegistrationOutcome> = {
  name: 'removeRegistration',
  leavesProjections: true,
  async run(repositories, context, { editionId, registrationId }) {
    await requireRemovable(repositories, context, editionId);
    const removed = await repositories.registrations.removeById(
      context.organizationId,
      editionId,
      registrationId,
    );
    if (!removed) {
      throw new CommandRejected('already_done', 'Ce joueur n’est plus inscrit à cette édition.');
    }
    return { editionId };
  },
};
