import { planRename, type RenameRefusal } from '../../domain/index.ts';
import { CommandRejected, type Command, type RejectionReason } from '../command.ts';

export interface RenamePlayerInput {
  readonly playerId: string;
  readonly nickname: string;
  /** L'admin sait qu'un autre joueur est connu sous ce pseudo, et le veut quand même. */
  readonly homonymAccepted: boolean;
}

export interface RenamePlayerOutcome {
  readonly playerId: string;
  readonly previousNickname: string;
  readonly nickname: string;
}

const REFUSALS: Readonly<Record<RenameRefusal, readonly [RejectionReason, string]>> = {
  empty: ['conflict', 'Le pseudo est vide ou illisible.'],
  too_long: ['conflict', 'Le pseudo dépasse 80 caractères.'],
  unchanged: ['already_done', 'Le joueur porte déjà ce pseudo.'],
  homonym: ['homonym', 'Un autre joueur porte ce pseudo, ou l’a porté.'],
};

/**
 * Renomme un joueur ; son ancien pseudo devient un alias (ADR 0004). Le recalcul de la chaîne ne
 * change aucune note : il refait l'ordre des ex æquo, que le pseudo départage.
 */
export const renamePlayer: Command<RenamePlayerInput, RenamePlayerOutcome> = {
  name: 'renamePlayer',
  async run({ players }, { organizationId }, { playerId, ...request }) {
    const player = await players.find(organizationId, playerId);
    if (!player) throw new CommandRejected('not_found', `Joueur ${playerId} introuvable.`);
    const directory = await players.importDirectory(organizationId);
    const previousNickname = player.nickname;
    const plan = planRename({ playerId, nickname: previousNickname }, request, directory.players);
    if (!plan.ok) throw new CommandRejected(...REFUSALS[plan.reason]);
    await players.rename(organizationId, playerId, plan.nickname);
    await players.addAlias(organizationId, playerId, plan.alias);
    return { playerId, previousNickname, nickname: plan.nickname };
  },
};
