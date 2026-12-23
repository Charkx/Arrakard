import { CommandRejected, type Command } from '../command.ts';
import { checkVersion } from '../edition-checks.ts';

export interface PublishEditionInput {
  readonly editionId: string;
  /** La version de l'édition que l'admin a sous les yeux (ADR 0005). */
  readonly version: number;
  /** Le MVP de soirée ; absent, l'édition garde le sien, si elle en a un (ADR 0048). */
  readonly eventMvpPlayerId?: string | undefined;
}

export interface PublishEditionOutcome {
  readonly editionId: string;
  readonly publicationId: string;
  readonly matchIds: readonly string[];
  readonly publishedAt: string;
  readonly version: number;
}

/**
 * Publie les brouillons d'une édition : ils deviennent visibles du public et
 * comptent dans les notes. La publication est un fait : quelle édition,
 * quels matchs, quand, par qui (ADR 0012). Elle peut désigner le MVP de soirée,
 * parmi les joueurs de l'édition (ADR 0048).
 */
export const publishEdition: Command<PublishEditionInput, PublishEditionOutcome> = {
  name: 'publishEdition',
  async run(
    { editions },
    { organizationId, actorUserId, now },
    { editionId, version, eventMvpPlayerId },
  ) {
    const edition = await editions.find(organizationId, editionId);
    if (!edition) {
      throw new CommandRejected('not_found', `Édition ${editionId} introuvable.`);
    }
    checkVersion(edition.version, version);
    if (edition.seasonClosed) {
      throw new CommandRejected(
        'season_closed',
        'La saison de cette édition est clôturée : ses notes sont figées.',
      );
    }
    if (edition.draftMatchIds.length === 0) {
      throw new CommandRejected(
        'nothing_to_publish',
        'Cette édition n’a aucun brouillon à publier.',
      );
    }
    if (eventMvpPlayerId !== undefined && !edition.playerIds.includes(eventMvpPlayerId)) {
      throw new CommandRejected('conflict', 'Le MVP de soirée doit avoir joué cette édition.');
    }
    const matchIds = edition.draftMatchIds.toSorted();
    const published = await editions.publish(
      organizationId,
      {
        editionId,
        matchIds,
        publishedAt: now,
        publishedBy: actorUserId,
        eventMvpPlayerId: eventMvpPlayerId ?? null,
      },
      version,
    );
    return { editionId, ...published, matchIds, publishedAt: now };
  },
};
