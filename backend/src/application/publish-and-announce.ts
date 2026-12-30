import { executeCommand, type Actor, type CommandServices } from './command.ts';
import {
  publishEdition,
  type PublishEditionInput,
  type PublishEditionOutcome,
} from './commands/publish-edition.ts';

/** Une annonce (glossaire) : ce que le salon doit dire d'une publication. Il en écrit le texte. */
export interface Announcement {
  readonly organizationSlug: string;
  readonly editionId: string;
  readonly publicationId: string;
  readonly editionName: string;
}

/** Ce que répond un salon qui n'a pas échoué. */
export type PostResult = 'sent' | 'not_configured';

/** Le salon où une organisation annonce ses publications. */
export interface AnnouncementChannel {
  /** Poste l'annonce ; `not_configured` si l'organisation n'a pas de salon. Échoue si elle n'est pas partie. */
  post(announcement: Announcement): Promise<PostResult>;
}

/** Ce qu'est devenue l'annonce d'une publication. */
export type AnnouncementStatus = PostResult | 'failed';

export interface PublishAndAnnounceServices extends CommandServices {
  readonly channel: AnnouncementChannel;
  /** Garde trace, hors de la base, d'une erreur que l'admin ne peut pas corriger. */
  readonly reportError: (context: string, error: unknown) => void;
}

export interface PublishAndAnnounceOutcome extends PublishEditionOutcome {
  readonly announcement: AnnouncementStatus;
}

/**
 * Publie une édition, puis l'annonce (ADR 0046). L'annonce part après la
 * validation de la publication, hors de sa transaction : un message ne
 * s'annule pas, et une panne du salon ne défait pas une publication.
 */
export async function publishAndAnnounce(
  services: PublishAndAnnounceServices,
  actor: Actor,
  input: PublishEditionInput,
): Promise<PublishAndAnnounceOutcome> {
  const published = await executeCommand(services, actor, publishEdition, input);
  return { ...published, announcement: await announce(services, actor, published) };
}

/** Ne lève jamais d'erreur : la publication est déjà faite, la réponse doit le dire à l'admin. */
async function announce(
  services: PublishAndAnnounceServices,
  actor: Actor,
  published: PublishEditionOutcome,
): Promise<AnnouncementStatus> {
  const result = await readAnnouncement(services, actor.organizationId, published)
    .then((announcement) => services.channel.post(announcement))
    .then(
      (status) => ({ announcement: status }),
      (error: unknown) => ({ announcement: 'failed' as const, reason: String(error) }),
    );
  if (result.announcement !== 'not_configured') {
    // Un journal en panne ne change pas le sort du message, que l'admin lit dans la réponse.
    await logAnnouncement(services, actor, published.publicationId, result).catch(
      (error: unknown) => {
        services.reportError(
          `announcePublication ${published.publicationId} ${JSON.stringify(result)}`,
          error,
        );
      },
    );
  }
  return result.announcement;
}

function readAnnouncement(
  { unitOfWork }: PublishAndAnnounceServices,
  organizationId: string,
  { editionId, publicationId }: PublishEditionOutcome,
): Promise<Announcement> {
  return unitOfWork.run(organizationId, async ({ editions, organizations }) => {
    const edition = await editions.find(organizationId, editionId);
    if (!edition) throw new Error(`Édition ${editionId} introuvable.`);
    return {
      organizationSlug: await organizations.slug(organizationId),
      editionId,
      publicationId,
      editionName: edition.name,
    };
  });
}

/**
 * Le sort de l'annonce, au journal des commandes. Il cite la publication et non
 * l'édition : annoncer n'est pas modifier l'édition (`admin_last_edition_change`).
 */
function logAnnouncement(
  { unitOfWork, clock }: PublishAndAnnounceServices,
  { organizationId, userId }: Actor,
  publicationId: string,
  outcome: { readonly announcement: AnnouncementStatus; readonly reason?: string },
): Promise<void> {
  return unitOfWork.run(organizationId, ({ commandLog }) =>
    commandLog.append({
      organizationId,
      command: 'announcePublication',
      actorUserId: userId,
      input: { publicationId },
      outcome,
      createdAt: clock.now().toISOString(),
    }),
  );
}
