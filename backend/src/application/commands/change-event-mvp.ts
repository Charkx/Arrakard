import { publicationToDesignate } from '../../domain/index.ts';
import { CommandRejected, type Command } from '../command.ts';
import { checkVersion } from '../edition-checks.ts';

export interface ChangeEventMvpInput {
  readonly editionId: string;
  /** La version de l'édition que l'admin a sous les yeux (ADR 0005). */
  readonly version: number;
  /** Le nouveau MVP de soirée ; null pour le retirer. */
  readonly eventMvpPlayerId: string | null;
}

export interface ChangeEventMvpOutcome {
  readonly editionId: string;
  /** Son MVP de soirée désormais, ou null. */
  readonly eventMvpPlayerId: string | null;
  /** La nouvelle version de l'édition. */
  readonly version: number;
}

/**
 * Change ou retire le MVP de soirée d'une édition sans rien publier (cas
 * d'usage A8, ADR 0050). Il a joué un match publié : la page de l'édition est
 * publique. Permis dans une saison clôturée.
 */
export const changeEventMvp: Command<ChangeEventMvpInput, ChangeEventMvpOutcome> = {
  name: 'changeEventMvp',
  async run({ editions }, { organizationId }, { editionId, version, eventMvpPlayerId }) {
    const edition = await editions.find(organizationId, editionId);
    if (!edition) throw new CommandRejected('not_found', `Édition ${editionId} introuvable.`);
    checkVersion(edition.version, version);
    if (eventMvpPlayerId !== null && !edition.publishedPlayerIds.includes(eventMvpPlayerId)) {
      throw new CommandRejected(
        'conflict',
        'Le MVP de soirée doit avoir joué un match publié de cette édition.',
      );
    }
    const newVersion = await editions.changeEventMvp(
      organizationId,
      editionId,
      eventMvpPlayerId === null
        ? null
        : {
            playerId: eventMvpPlayerId,
            publicationId: publicationToDesignate(edition.publications, edition.matchIds),
          },
      version,
    );
    return { editionId, eventMvpPlayerId, version: newVersion };
  },
};
