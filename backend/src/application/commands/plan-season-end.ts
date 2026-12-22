import { CommandRejected, type Command } from '../command.ts';
import { rejectPlannedEndBeforeStart } from '../seasons.ts';

export interface PlanSeasonEndInput {
  readonly seasonId: string;
  /** Date ISO (AAAA-MM-JJ), ou null pour effacer la fin prévue. */
  readonly plannedEndDate: string | null;
}

export interface PlanSeasonEndOutcome {
  readonly seasonId: string;
  readonly plannedEndDate: string | null;
}

/**
 * Prévoit la fin d'une saison ouverte, ou la déplace, ou l'efface (écart E18
 * de la maquette). La date est seulement affichée : la saison ne se clôt que
 * par `closeSeason`.
 */
export const planSeasonEnd: Command<PlanSeasonEndInput, PlanSeasonEndOutcome> = {
  name: 'planSeasonEnd',
  async run({ seasons }, { organizationId }, { seasonId, plannedEndDate }) {
    const season = await seasons.find(organizationId, seasonId);
    if (!season) throw new CommandRejected('not_found', `Saison ${seasonId} introuvable.`);
    if (season.status === 'closed') {
      throw new CommandRejected('season_closed', 'Cette saison est clôturée.');
    }
    rejectPlannedEndBeforeStart(season.startDate, plannedEndDate);
    await seasons.planEnd(organizationId, seasonId, plannedEndDate);
    return { seasonId, plannedEndDate };
  },
};
