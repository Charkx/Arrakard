import { CommandRejected, type Command } from '../command.ts';

export interface ReorderFollowedChannelsInput {
  /** La liste que l'admin a sous les yeux : elle tient lieu de version (ADR 0009). */
  readonly before: readonly string[];
  /** Les mêmes chaînes, dans le nouvel ordre. */
  readonly after: readonly string[];
}

export type ReorderFollowedChannelsOutcome = ReorderFollowedChannelsInput;

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((login, i) => login === b[i]);

/** Change l'ordre des chaînes suivies, si personne ne l'a changé depuis que l'admin l'a lu. */
export const reorderFollowedChannels: Command<
  ReorderFollowedChannelsInput,
  ReorderFollowedChannelsOutcome
> = {
  name: 'reorderFollowedChannels',
  leavesProjections: true,
  async run({ followedChannels }, { organizationId }, { before, after }) {
    const logins = await followedChannels.list(organizationId);
    if (!sameList(before, logins)) {
      throw new CommandRejected('stale_version', 'La liste des chaînes a changé entre-temps.');
    }
    if (!sameList(after.toSorted(), logins.toSorted())) {
      throw new CommandRejected('conflict', 'L’ordre doit citer chaque chaîne suivie, une fois.');
    }
    await followedChannels.replaceAll(organizationId, after);
    return { before, after };
  },
};
