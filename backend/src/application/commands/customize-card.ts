import {
  availableBackgrounds,
  availableTitles,
  riotAccountsProblem,
  type RiotAccountsProblem,
} from '../../domain/index.ts';
import type { CustomizationChange } from '../cards.ts';
import { CommandRejected, type Command } from '../command.ts';
import { ownDiscordAccount } from '../registration-checks.ts';

export type CustomizeCardInput = CustomizationChange;

export interface CustomizeCardOutcome {
  readonly playerId: string;
}

const ACCOUNTS_REFUSED: Readonly<Record<RiotAccountsProblem, string>> = {
  malformed: 'Un compte Riot s’écrit Nom#TAG.',
  duplicate: 'Le même compte Riot figure deux fois.',
  severalMains: 'Un seul compte Riot peut être le principal.',
  tooMany: 'Il y a trop de comptes Riot.',
};

/**
 * Personnaliser sa carte (cas d'usage J2, ADR 0055). Un joueur ne modifie que la
 * sienne : le serveur la retrouve par son compte Discord. Un titre ou un fond
 * que son palier ou son parcours ne permet pas est refusé ; en retirer un est
 * toujours permis.
 */
export const customizeCard: Command<CustomizeCardInput, CustomizeCardOutcome> = {
  name: 'customizeCard',
  openToMembers: true,
  leavesProjections: true,
  // Le journal est lu par les admins : les comptes Riot n'y entrent pas.
  loggedInput: ({ riotAccounts, ...look }) => ({
    ...look,
    ...(riotAccounts && { riotAccounts: riotAccounts.length }),
  }),
  async run(repositories, context, change) {
    const { cards } = repositories;
    const { organizationId } = context;
    const account = await ownDiscordAccount(repositories, context);
    const card = await cards.ownCard(organizationId, account.id);
    if (!card) throw new CommandRejected('not_found', 'Aucune carte n’est liée à ce compte.');

    const { title, background, riotAccounts } = change;
    if (title != null && !availableTitles(card.career).includes(title)) {
      throw new CommandRejected('option_locked', 'Ce titre n’est pas débloqué.');
    }
    if (background != null && !availableBackgrounds(card.career).includes(background)) {
      throw new CommandRejected('option_locked', 'Ce fond n’est pas débloqué.');
    }
    const problem = riotAccounts && riotAccountsProblem(riotAccounts);
    if (problem) throw new CommandRejected('conflict', ACCOUNTS_REFUSED[problem]);

    await cards.customize(organizationId, card.playerId, change);
    return { playerId: card.playerId };
  },
};
