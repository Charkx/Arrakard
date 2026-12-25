import { previewPublication, rulesInForce, type PublicationPreview } from '../domain/index.ts';
import { CommandRejected, type Actor, type CommandServices } from './command.ts';

export interface ReadPublicationPreviewInput {
  readonly editionId: string;
}

/** L'aperçu, et la version de l'édition qu'il décrit : celle que l'admin publiera (ADR 0005). */
export interface ReadPublicationPreviewOutcome extends PublicationPreview {
  readonly version: number;
  /** Les joueurs de l'édition, publiés ou en brouillon : ceux qui peuvent en être le MVP. */
  readonly editionPlayerIds: readonly string[];
}

/**
 * Lit l'aperçu d'une publication (ADR 0012) : ce que publier les brouillons de
 * l'édition changera. Réservé aux admins ; une lecture, donc ni journal ni
 * recalcul. Sans brouillon, l'aperçu est vide.
 */
export function readPublicationPreview(
  { unitOfWork }: Pick<CommandServices, 'unitOfWork'>,
  { organizationId, userId }: Actor,
  { editionId }: ReadPublicationPreviewInput,
): Promise<ReadPublicationPreviewOutcome> {
  return unitOfWork.run(organizationId, async (ports) => {
    if (!(await ports.memberships.isAdmin(organizationId, userId))) {
      throw new CommandRejected('forbidden', 'Seul un admin de l’organisation peut le faire.');
    }
    const edition = await ports.editions.find(organizationId, editionId);
    if (!edition) throw new CommandRejected('not_found', `Édition ${editionId} introuvable.`);

    const originRules = await ports.organizations.originRules(organizationId);
    const published = await ports.facts.readFacts(organizationId);
    const drafts = await ports.facts.readDrafts(organizationId, editionId);
    return {
      ...previewPublication(published, drafts, rulesInForce(published, originRules)),
      version: edition.version,
      editionPlayerIds: edition.playerIds,
    };
  });
}
