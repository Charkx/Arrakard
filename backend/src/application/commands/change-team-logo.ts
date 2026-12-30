import { readLogo, type LogoProblem } from '../../domain/index.ts';
import { CommandRejected, type Command } from '../command.ts';
import type { TeamLogoFiles } from '../team-logos.ts';

export interface ChangeTeamLogoInput {
  readonly teamId: string;
  /** Le nouveau logo, déjà cadré, ou null pour revenir au tag. */
  readonly image: Uint8Array<ArrayBuffer> | null;
}

export interface ChangeTeamLogoOutcome {
  readonly teamId: string;
  /** Le nom de son image dans le stockage ; null sans logo. */
  readonly file: string | null;
  /** L'image qui ne sert plus, à supprimer du stockage. */
  readonly replaced: string | null;
}

const REFUSALS: Readonly<Record<LogoProblem, string>> = {
  tooHeavy: 'Ce logo est trop lourd : 512 Kio au plus.',
  notAnImage: 'Ce fichier n’est pas une image PNG, JPEG ou WebP.',
};

/**
 * Donne son logo à une équipe, ou le retire (ADR 0079). L'image est déposée dans la transaction,
 * trois secondes au plus : une équipe ne porte jamais un logo qui n'est pas là.
 */
export const changeTeamLogo = (
  files: Pick<TeamLogoFiles, 'nameFor' | 'put'>,
): Command<ChangeTeamLogoInput, ChangeTeamLogoOutcome> => ({
  name: 'changeTeamLogo',
  leavesProjections: true,
  loggedInput: ({ teamId }) => ({ teamId }),
  async run({ teams }, { organizationId }, { teamId, image }) {
    const team = await teams.find(organizationId, teamId);
    if (!team) throw new CommandRejected('not_found', `Équipe ${teamId} introuvable.`);
    if (team.archived) throw new CommandRejected('conflict', 'Cette équipe est archivée.');

    let file: string | null = null;
    if (image !== null) {
      const reading = readLogo(image);
      if ('problem' in reading) throw new CommandRejected('conflict', REFUSALS[reading.problem]);
      file = await files.nameFor(teamId, image, reading.type);
      await files.put(file, image, reading.type);
    }
    const previous = await teams.changeLogo(organizationId, teamId, file);
    return { teamId, file, replaced: previous === file ? null : previous };
  },
});
