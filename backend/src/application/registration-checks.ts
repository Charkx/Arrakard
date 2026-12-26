import {
  registrationsRemovable,
  registrationsOpen,
  type EditionStatusFacts,
} from '../domain/index.ts';
import { CommandRejected, type CommandContext, type Repositories } from './command.ts';
import type { EditionState } from './editions.ts';
import type { DiscordAccount } from './memberships.ts';
import { dayInParis } from './seasons.ts';

/** L'édition et ce dont dépendent ses inscriptions. Archivée, elle n'est plus publique : introuvable. */
async function editionWithFacts(
  { editions }: Repositories,
  organizationId: string,
  editionId: string,
): Promise<{ readonly edition: EditionState; readonly facts: EditionStatusFacts }> {
  const edition = await editions.find(organizationId, editionId);
  if (!edition || edition.archived) {
    throw new CommandRejected('not_found', `Édition ${editionId} introuvable.`);
  }
  if (edition.seasonClosed) {
    throw new CommandRejected('season_closed', 'La saison de cette édition est clôturée.');
  }
  const publishedFinals = edition.finals.filter((f) => !edition.draftMatchIds.includes(f.matchId));
  const facts = {
    ...edition,
    hasPublishedResults: edition.matchIds.length > edition.draftMatchIds.length,
    hasPublishedFinal: publishedFinals.length > 0,
  };
  return { edition, facts };
}

/** L'édition, si ses inscriptions sont ouvertes aujourd'hui, à Paris (glossaire). */
export async function openEdition(
  repositories: Repositories,
  { organizationId, now }: CommandContext,
  editionId: string,
): Promise<EditionState> {
  const { edition, facts } = await editionWithFacts(repositories, organizationId, editionId);
  if (!registrationsOpen(facts, dayInParis(now))) {
    throw new CommandRejected('conflict', 'Les inscriptions à cette édition ne sont pas ouvertes.');
  }
  return edition;
}

/** Refuse si un admin ne peut plus retirer d'inscrit de cette édition aujourd'hui, à Paris (glossaire). */
export async function requireRemovable(
  repositories: Repositories,
  { organizationId, now }: CommandContext,
  editionId: string,
): Promise<void> {
  const { facts } = await editionWithFacts(repositories, organizationId, editionId);
  if (!registrationsRemovable(facts, dayInParis(now))) {
    throw new CommandRejected(
      'conflict',
      'On ne retire plus un inscrit une fois les premiers résultats publiés ou l’édition terminée.',
    );
  }
}

/** Le compte Discord de qui exécute la commande : jamais reçu du site (ADR 0002). */
export async function ownDiscordAccount(
  { identities }: Repositories,
  { actorUserId }: CommandContext,
): Promise<DiscordAccount> {
  const account = await identities.discordAccount(actorUserId);
  if (!account) {
    throw new CommandRejected('forbidden', 'Il faut être connecté avec un compte Discord.');
  }
  return account;
}
