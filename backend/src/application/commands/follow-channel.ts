import { channelLogin } from '../../domain/index.ts';
import { CommandRejected, type Command } from '../command.ts';
import type { ChannelDirectory } from '../followed-channels.ts';

export interface FollowChannelInput {
  /** Le nom de la chaîne, ou son adresse sur twitch.tv. */
  readonly channel: string;
}

export interface FollowChannelOutcome {
  readonly login: string;
}

/**
 * Suit une chaîne Twitch, en fin de liste (cas d'usage A10, ADR 0059). Twitch est interrogé
 * dans la transaction, trois secondes au plus : on ne fait que lire, et un échec n'écrit rien.
 */
export const followChannel = (
  twitch: ChannelDirectory,
): Command<FollowChannelInput, FollowChannelOutcome> => ({
  name: 'followChannel',
  leavesProjections: true,
  async run({ followedChannels }, { organizationId }, { channel }) {
    const login = channelLogin(channel);
    if (login === null) {
      throw new CommandRejected(
        'conflict',
        'Ce n’est ni un nom de chaîne Twitch, ni son adresse sur twitch.tv.',
      );
    }
    const logins = await followedChannels.list(organizationId);
    if (logins.includes(login)) {
      throw new CommandRejected('already_done', `La chaîne « ${login} » est déjà suivie.`);
    }
    if (!(await twitch.exists(login))) {
      throw new CommandRejected('not_found', `Twitch ne connaît pas la chaîne « ${login} ».`);
    }
    await followedChannels.replaceAll(organizationId, [...logins, login]);
    return { login };
  },
});
