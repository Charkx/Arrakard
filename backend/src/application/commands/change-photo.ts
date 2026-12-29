import { CommandRejected, type Command } from '../command.ts';
import { ownDiscordAccount } from '../registration-checks.ts';

export interface ChangePhotoInput {
  /** Vrai pour remettre sa photo Discord, faux pour la retirer. */
  readonly shown: boolean;
}

export interface ChangePhotoOutcome {
  readonly playerId: string;
}

/**
 * Retirer sa photo du site, ou la remettre (ADR 0075). Un joueur ne décide que pour la
 * sienne : le serveur la retrouve par son compte Discord. Retirée, son image est à supprimer
 * tout de suite, et les connexions suivantes ne la recopient pas.
 */
export const changePhoto: Command<ChangePhotoInput, ChangePhotoOutcome> = {
  name: 'changePhoto',
  openToMembers: true,
  leavesProjections: true,
  async run(repositories, context, { shown }) {
    const { cards, photos } = repositories;
    const { organizationId, now } = context;
    const account = await ownDiscordAccount(repositories, context);
    const card = await cards.ownCard(organizationId, account.id);
    if (!card) throw new CommandRejected('not_found', 'Aucune carte n’est liée à ce compte.');

    const stored = await photos.find(organizationId, account.id);
    if (shown) {
      if (stored?.withdrawn) {
        await photos.save(organizationId, account.id, { ...stored, withdrawn: false });
      }
    } else {
      await photos.save(organizationId, account.id, {
        file: null,
        avatarHash: null,
        withdrawn: true,
      });
      if (stored?.file != null) await photos.scheduleDeletion(organizationId, [stored.file], now);
    }
    return { playerId: card.playerId };
  },
};
