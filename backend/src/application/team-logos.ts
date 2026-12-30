import type { ImageType } from '../domain/index.ts';
import { executeCommand, type Actor, type CommandServices } from './command.ts';
import {
  changeTeamLogo,
  type ChangeTeamLogoInput,
  type ChangeTeamLogoOutcome,
} from './commands/change-team-logo.ts';

/** Le stockage public des logos (ADR 0079). */
export interface TeamLogoFiles {
  /** Le nom de cette image pour cette équipe. La même image a toujours le même nom. */
  nameFor(teamId: string, image: Uint8Array<ArrayBuffer>, type: ImageType): Promise<string>;
  put(file: string, image: Uint8Array<ArrayBuffer>, type: ImageType): Promise<void>;
  /** Supprime ces images ; une image déjà absente n'est pas une erreur. */
  remove(files: readonly string[]): Promise<void>;
}

export interface TeamLogoServices extends CommandServices {
  readonly files: TeamLogoFiles;
  /** Garde trace, hors de la base, d'une erreur que l'admin ne peut pas corriger. */
  readonly reportError: (context: string, error: unknown) => void;
}

/**
 * Change le logo d'une équipe, puis supprime l'image qu'il remplace. Après la transaction : une
 * image supprimée trop tôt manquerait si elle échouait. Une suppression manquée ne laisse qu'un
 * fichier inutile, qui n'est pas une donnée privée : elle est notée, pas réessayée.
 */
export async function changeTeamLogoAndPurge(
  services: TeamLogoServices,
  actor: Actor,
  input: ChangeTeamLogoInput,
): Promise<ChangeTeamLogoOutcome> {
  const { files, reportError } = services;
  const outcome = await executeCommand(services, actor, changeTeamLogo(files), input);
  if (outcome.replaced !== null) {
    await files.remove([outcome.replaced]).catch((error: unknown) => {
      reportError('changeTeamLogo', error);
    });
  }
  return outcome;
}
