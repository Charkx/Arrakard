import { CommandRejected, type Command } from '../command.ts';

export interface UnfollowChannelInput {
  readonly login: string;
}

export type UnfollowChannelOutcome = UnfollowChannelInput;

/** Ne suit plus une chaîne Twitch ; les autres gardent leur ordre. Twitch n'est pas interrogé. */
export const unfollowChannel: Command<UnfollowChannelInput, UnfollowChannelOutcome> = {
  name: 'unfollowChannel',
  leavesProjections: true,
  async run({ followedChannels }, { organizationId }, { login }) {
    const logins = await followedChannels.list(organizationId);
    if (!logins.includes(login)) {
      throw new CommandRejected('stale_version', `La chaîne « ${login} » n’est plus suivie.`);
    }
    await followedChannels.replaceAll(
      organizationId,
      logins.filter((other) => other !== login),
    );
    return { login };
  },
};
