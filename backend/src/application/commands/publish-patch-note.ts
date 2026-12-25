import type { RatingRulesName } from '../../domain/index.ts';
import { CommandRejected, type Command } from '../command.ts';
import type { PatchNoteText } from '../patch-notes.ts';

export interface PublishPatchNoteInput extends PatchNoteText {
  /** La formule à mettre en vigueur. */
  readonly rules: RatingRulesName;
}

export interface PublishPatchNoteOutcome {
  readonly patchNoteId: string;
  readonly rules: RatingRulesName;
  /** La formule qu'elle remplace. */
  readonly previousRules: RatingRulesName;
  /** La saison active, que la nouvelle formule recalcule ; null entre deux saisons. */
  readonly seasonId: string | null;
  readonly publishedAt: string;
}

/**
 * Publie une note de patch (ADR 0060) : la formule entre en vigueur, et le recalcul qui
 * suit note toute la saison active avec elle. Les saisons clôturées gardent la leur.
 */
export const publishPatchNote: Command<PublishPatchNoteInput, PublishPatchNoteOutcome> = {
  name: 'publishPatchNote',
  async run({ patchNotes, seasons }, { organizationId, actorUserId, now }, input) {
    const { rules } = input;
    const previousRules = await patchNotes.latestRules(organizationId);
    if (rules === previousRules) {
      throw new CommandRejected('already_done', 'Cette formule est déjà en vigueur.');
    }
    const seasonId = (await seasons.activeSeasonId(organizationId)) ?? null;
    const patchNoteId = await patchNotes.publish(organizationId, {
      ...input,
      seasonId,
      publishedAt: now,
      publishedBy: actorUserId,
    });
    return { patchNoteId, rules, previousRules, seasonId, publishedAt: now };
  },
};
