import { isEditionFull, type DesiredRole } from '../../domain/index.ts';
import { CommandRejected, type Command } from '../command.ts';
import { openEdition, ownDiscordAccount } from '../registration-checks.ts';

export interface RegisterInput {
  readonly editionId: string;
  readonly role: DesiredRole;
}

export interface RegisterOutcome {
  readonly editionId: string;
  readonly role: DesiredRole;
}

/**
 * S'inscrire à une édition à venir, ou y changer de rôle (cas d'usage J3,
 * ADR 0054). Un membre n'inscrit que lui-même. Dans une édition pleine, un
 * inscrit change encore de rôle : il ne prend pas de place.
 */
export const register: Command<RegisterInput, RegisterOutcome> = {
  name: 'register',
  openToMembers: true,
  leavesProjections: true,
  async run(repositories, context, { editionId, role }) {
    const { organizationId } = context;
    const { players, registrations } = repositories;
    const { capacity } = await openEdition(repositories, context, editionId);
    const account = await ownDiscordAccount(repositories, context);

    const registered = await registrations.isRegistered(organizationId, editionId, account.id);
    if (!registered) {
      const count = await registrations.count(organizationId, editionId);
      if (isEditionFull(count, capacity)) {
        throw new CommandRejected('edition_full', `L’édition est complète (${count} inscrits).`);
      }
    }

    const card = await players.linkedCard(organizationId, account.id);
    await registrations.save(organizationId, {
      editionId,
      discordUserId: account.id,
      pseudo: card?.nickname ?? account.name,
      role,
    });
    return { editionId, role };
  },
};
