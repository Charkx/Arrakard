import {
  executeCommand,
  type Actor,
  type CommandServices,
  type TransactionPorts,
} from './command.ts';
import { changePhoto, type ChangePhotoInput } from './commands/change-photo.ts';
import {
  linkDiscordAccount,
  type LinkDiscordAccountInput,
  type LinkDiscordAccountOutcome,
} from './commands/link-discord-account.ts';
import {
  syncDiscordRole,
  type SyncDiscordRoleInput,
  type SyncDiscordRoleOutcome,
  type SyncDiscordRoleServices,
} from './sync-discord-role.ts';

/** Ce qu'on garde de la photo d'un compte Discord (ADR 0075). */
export interface StoredPhoto {
  /** Le nom de l'image dans le stockage, tiré au hasard ; null sans image. */
  readonly file: string | null;
  /** L'empreinte que Discord donne à cette photo : la même, rien à recopier. Null sans image. */
  readonly avatarHash: string | null;
  /** Le joueur a retiré sa photo : elle ne revient que s'il la remet. */
  readonly withdrawn: boolean;
}

/**
 * Les photos, par compte Discord et non par joueur : après une fusion ou un autre lien, la
 * photo suit la personne sans que rien ne la déplace.
 */
export interface PhotoRepository {
  find(organizationId: string, discordUserId: string): Promise<StoredPhoto | undefined>;
  save(organizationId: string, discordUserId: string, photo: StoredPhoto): Promise<void>;
  /** Ces images sont à supprimer du stockage à partir de cette date ISO. */
  scheduleDeletion(organizationId: string, files: readonly string[], from: string): Promise<void>;
  /** Ces images ne sont plus à supprimer : elles servent, ou elles n'existent plus. */
  unscheduleDeletion(organizationId: string, files: readonly string[]): Promise<void>;
  /** Oublie les photos dont le compte n'a plus de carte en service, et met leur image à supprimer. */
  releaseUnlinked(organizationId: string, now: string): Promise<void>;
  /** Les images à supprimer à cette date ISO. */
  dueForDeletion(organizationId: string, now: string): Promise<readonly string[]>;
}

/** La photo d'un compte chez Discord. */
export interface DiscordPhoto {
  readonly discordUserId: string;
  readonly avatarHash: string;
}

/** Demande une photo à Discord. Échoue si ce qu'il rend n'est pas une image acceptée. */
export interface PhotoSource {
  download(photo: DiscordPhoto): Promise<Uint8Array<ArrayBuffer>>;
}

/** Le stockage public des images. */
export interface PhotoFiles {
  /** Un nom d'image neuf, impossible à deviner, qui ne dit rien du joueur ni de son compte. */
  newName(): string;
  put(file: string, image: Uint8Array<ArrayBuffer>): Promise<void>;
  /** Supprime ces images ; une image déjà absente n'est pas une erreur. */
  remove(files: readonly string[]): Promise<void>;
}

export interface PhotoServices extends CommandServices {
  readonly source: PhotoSource;
  readonly files: PhotoFiles;
  /** Garde trace, hors de la base, d'une erreur que le joueur ne peut pas corriger. */
  readonly reportError: (context: string, error: unknown) => void;
}

/**
 * L'empreinte de la photo dans l'adresse que Supabase Auth garde du compte ; null sans photo.
 * Le serveur refait l'adresse lui-même : celle-ci n'est jamais suivie telle quelle.
 */
export function avatarHashOf(url: string | null, discordUserId: string): string | null {
  const [, account, hash] =
    /^https:\/\/cdn\.discordapp\.com\/avatars\/(\d+)\/((?:a_)?[0-9a-f]{32})\.\w+$/.exec(
      url ?? '',
    ) ?? [];
  return hash !== undefined && account === discordUserId ? hash : null;
}

/** Le temps laissé à une copie pour finir : passé ce délai, une image qui ne sert pas est à supprimer. */
const COPY_MS = 10 * 60_000;

const later = (now: Date, ms: number) => new Date(now.getTime() + ms).toISOString();

/** Le compte Discord de l'utilisateur, s'il a une carte en service et n'a pas retiré sa photo. */
async function wantedPhoto(
  { identities, cards, photos }: TransactionPorts,
  { organizationId, userId }: Actor,
) {
  const avatar = await identities.discordAvatar(userId);
  if (!avatar || !(await cards.ownCard(organizationId, avatar.discordUserId))) return undefined;
  const stored = await photos.find(organizationId, avatar.discordUserId);
  if (stored?.withdrawn) return undefined;
  const { discordUserId, url } = avatar;
  return { discordUserId, avatarHash: avatarHashOf(url, discordUserId), stored };
}

/**
 * Copie la photo Discord de l'utilisateur dans le stockage si elle a changé, et dit s'il en a
 * une. L'image voyage hors transaction : le verrou de l'organisation n'attend pas Discord. Son
 * nom est d'abord inscrit « à supprimer » : si la copie s'arrête en route, rien ne traîne.
 */
async function refreshPhoto(services: PhotoServices, actor: Actor): Promise<boolean> {
  const { unitOfWork, clock, source, files } = services;
  const { organizationId } = actor;
  const file = files.newName();

  const plan = await unitOfWork.run(organizationId, async (ports) => {
    const wanted = await wantedPhoto(ports, actor);
    if (!wanted) return { shown: false };
    const { discordUserId, avatarHash, stored } = wanted;
    if (avatarHash === null) {
      if (stored) await forgetPhoto(ports, organizationId, discordUserId, stored, clock.now());
      return { shown: false };
    }
    if (stored?.avatarHash === avatarHash) return { shown: true };
    await ports.photos.scheduleDeletion(organizationId, [file], later(clock.now(), COPY_MS));
    return { shown: false, toCopy: { discordUserId, avatarHash } };
  });
  const { toCopy } = plan;
  if (!toCopy) return plan.shown;

  await files.put(file, await source.download(toCopy));

  return unitOfWork.run(organizationId, async (ports) => {
    const { photos } = ports;
    const now = clock.now().toISOString();
    // Pendant la copie, il a pu retirer sa photo, en changer, ou un admin délier sa carte.
    const wanted = await wantedPhoto(ports, actor);
    if (wanted?.avatarHash !== toCopy.avatarHash) {
      await photos.scheduleDeletion(organizationId, [file], now);
      return wanted?.stored?.file != null;
    }
    const previous = wanted.stored?.file ?? null;
    await photos.save(organizationId, toCopy.discordUserId, {
      file,
      avatarHash: toCopy.avatarHash,
      withdrawn: false,
    });
    await photos.unscheduleDeletion(organizationId, [file]);
    if (previous !== null) await photos.scheduleDeletion(organizationId, [previous], now);
    return true;
  });
}

/** Il n'a plus de photo chez Discord : la dernière copie s'en va aussi. */
async function forgetPhoto(
  { photos }: TransactionPorts,
  organizationId: string,
  discordUserId: string,
  stored: StoredPhoto,
  now: Date,
): Promise<void> {
  if (stored.file === null) return;
  await photos.save(organizationId, discordUserId, { ...stored, file: null, avatarHash: null });
  await photos.scheduleDeletion(organizationId, [stored.file], now.toISOString());
}

/**
 * Supprime du stockage les images qui ne servent plus. Ne lève jamais d'erreur : une image non
 * supprimée reste inscrite, et le passage suivant réessaie.
 */
async function purgePhotos(services: PhotoServices, organizationId: string): Promise<void> {
  const { unitOfWork, clock, files, reportError } = services;
  try {
    const due = await unitOfWork.run(organizationId, async ({ photos }) => {
      const now = clock.now().toISOString();
      await photos.releaseUnlinked(organizationId, now);
      return photos.dueForDeletion(organizationId, now);
    });
    if (due.length === 0) return;
    await files.remove(due);
    await unitOfWork.run(organizationId, ({ photos }) =>
      photos.unscheduleDeletion(organizationId, due),
    );
  } catch (error) {
    reportError('purgePhotos', error);
  }
}

/**
 * La connexion : le rôle d'abord (ADR 0030), puis la photo. Rien de ce qui arrive à la photo
 * n'empêche de se connecter.
 */
export async function syncDiscordRoleAndPhoto(
  services: SyncDiscordRoleServices & PhotoServices,
  userId: string,
  input: SyncDiscordRoleInput,
): Promise<SyncDiscordRoleOutcome> {
  const outcome = await syncDiscordRole(services, userId, input);
  const { organizationId } = input;
  if (outcome.role !== null) {
    await refreshPhoto(services, { userId, organizationId }).catch((error: unknown) => {
      services.reportError('refreshPhoto', error);
    });
  }
  await purgePhotos(services, organizationId);
  return outcome;
}

/**
 * Ce que devient la photo : montrée, retirée, absente chez Discord, ou pas copiée à cause
 * d'une panne.
 */
export type PhotoStatus = 'shown' | 'removed' | 'none' | 'unavailable';

/** Retire ou remet sa photo (`changePhoto`), puis met le stockage d'accord avec ce choix. */
export async function changeMyPhoto(
  services: PhotoServices,
  actor: Actor,
  input: ChangePhotoInput,
): Promise<{ readonly photo: PhotoStatus }> {
  await executeCommand(services, actor, changePhoto, input);
  const photo = input.shown ? await showPhoto(services, actor) : 'removed';
  await purgePhotos(services, actor.organizationId);
  return { photo };
}

async function showPhoto(services: PhotoServices, actor: Actor): Promise<PhotoStatus> {
  try {
    return (await refreshPhoto(services, actor)) ? 'shown' : 'none';
  } catch (error) {
    services.reportError('refreshPhoto', error);
    return 'unavailable';
  }
}

/** Lie ou délie une carte, puis supprime l'image d'un compte qui n'en a plus. */
export async function linkDiscordAccountAndPurge(
  services: PhotoServices,
  actor: Actor,
  input: LinkDiscordAccountInput,
): Promise<LinkDiscordAccountOutcome> {
  const outcome = await executeCommand(services, actor, linkDiscordAccount, input);
  await purgePhotos(services, actor.organizationId);
  return outcome;
}
